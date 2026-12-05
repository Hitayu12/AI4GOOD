import { PageLoading } from '../../components/common/PageLoading';
import { LatestTrade, TradeProgress } from './TradeProgress';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ApiClient } from '../../api/client';
import type { DatasetMetadata, MarketDataBar, Order, Performance, Portfolio, Simulation, Transaction } from '../../api/types';
import { readPractice, writePractice } from '../practiceStorage';
import { PortfolioView } from '../portfolio/PortfolioView';
import { formatUSD } from '../portfolio/portfolioUtils';

interface Props {
  api: ApiClient;
  accountId: string;
  page: 'trading' | 'portfolio';
  orderTiming: boolean;
  onReflect: () => void;
}

const asId = (value: unknown): value is string => typeof value === 'string';
const message = (error: unknown) => error instanceof Error ? error.message : 'The connected service could not complete this request.';

export function ConnectedTradeView({ api, accountId, page, orderTiming, onReflect }: Props) {
  const key = `connected-replay:${accountId}`;
  const [simulations, setSimulations] = useState<Simulation[]>();
  const [datasets, setDatasets] = useState<DatasetMetadata[]>([]);
  const [datasetId, setDatasetId] = useState('');
  const [simulationId, setSimulationId] = useState(() => readPractice(key, asId) ?? '');
  const [symbol, setSymbol] = useState('');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [quantity, setQuantity] = useState('1');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const [snapshot, setSnapshot] = useState<{
    simulation: Simulation;
    portfolio: Portfolio;
    performance: Performance;
    orders: Order[];
    transactions: Transaction[];
  }>();
  const simulation = snapshot?.simulation;
  const selectedSymbol = simulation?.symbols.includes(symbol) ? symbol : simulation?.symbols[0];
  const [quote, setQuote] = useState<MarketDataBar>();
  const [quoteError, setQuoteError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadError('');
    void Promise.all([api.getSimulations(), api.getDatasets()]).then(([saved, available]) => {
      if (!active) return;
      const usable = available.items.filter(dataset => dataset.session_dates.length > 1);
      setDatasets(usable);
      setDatasetId(current => usable.some(dataset => dataset.id === current) ? current : usable[0]?.id ?? '');
      setSimulations(saved.items);
      setSimulationId(current => saved.items.some(sim => sim.id === current) ? current : saved.items[0]?.id ?? '');
    }).catch(failure => { if (active) setLoadError(message(failure)); });
    return () => { active = false; };
  }, [api, revision]);

  useEffect(() => {
    if (!simulationId || !simulations?.some(sim => sim.id === simulationId)) return;
    let active = true;
    writePractice(key, simulationId);
    setSnapshot(undefined);
    setLoadError('');
    void (async () => {
      // The version check prevents showing data from two different session cursors.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const before = await api.getSimulation(simulationId);
        const [portfolio, performance, orders, transactions] = await Promise.all([
          api.getPortfolio(simulationId), api.getPerformance(simulationId),
          api.getOrders(simulationId), api.getTransactions(simulationId),
        ]);
        const after = await api.getSimulation(simulationId);
        if (!active) return;
        if (before.version === after.version) {
          setSnapshot({ simulation: after, portfolio, performance, orders: orders.items, transactions: transactions.items });
          return;
        }
      }
      throw new Error('This simulation changed while loading. Reload the simulation to continue.');
    })().catch(failure => { if (active) setLoadError(message(failure)); });
    return () => { active = false; };
  }, [api, key, simulationId, simulations]);

  useEffect(() => {
    setQuote(undefined);
    setQuoteError('');
    if (page !== 'trading' || !simulation || !selectedSymbol) return;
    const request = new AbortController();
    void api.getMarketData(simulation.id, selectedSymbol, request.signal).then(({ items }) => {
      if (!request.signal.aborted) setQuote(items.at(-1));
    }).catch(failure => { if (!request.signal.aborted) setQuoteError(message(failure)); });
    return () => request.abort();
  }, [api, page, selectedSymbol, simulation]);

  async function mutate(action: () => Promise<string>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setNotice(await action());
      setSnapshot(undefined);
      setRevision(current => current + 1);
    } catch (failure) {
      setError(message(failure));
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function start() {
    const dataset = datasets.find(item => item.id === datasetId);
    if (!dataset) return;
    void mutate(async () => {
      const result = await api.createSimulation({
        dataset_id: dataset.id, start_session: dataset.session_dates[0],
        end_session: dataset.session_dates[dataset.session_dates.length - 1], initial_cash: '10000.00',
      }, `trade-lab.start.${dataset.id}`);
      setSimulationId(result.id);
      return 'Practice account created with $10,000 in virtual cash.';
    });
  }

  function queue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!simulation || !selectedSymbol) return;
    const shares = Number(quantity);
    if (!Number.isInteger(shares) || shares < 1 || shares > 1_000_000) return;
    void mutate(async () => {
      await api.createOrder(simulation.id, {
        symbol: selectedSymbol, quantity: shares, side, expected_version: simulation.version,
      }, `trade-lab.order.${simulation.version}.${selectedSymbol}.${side}.${shares}`);
      return 'Order queued for the next opening price.';
    });
  }

  function advance() {
    if (!simulation) return;
    void mutate(async () => {
      const result = await api.advanceSimulation(simulation.id, simulation.version, `trade-lab.advance.${simulation.version}`);
      const fill = result.order_results[0];
      if (fill?.status === 'filled') return `Filled ${fill.quantity} ${fill.symbol} at ${formatUSD(Number(fill.execution_price))}.`;
      if (fill?.status === 'rejected') return `Order rejected: ${fill.rejection_code?.replace(/_/g, ' ') ?? 'could not fill'}.`;
      return `Advanced to ${result.simulation.current_session}.`;
    });
  }

  const pending = snapshot?.orders.find(order => order.status === 'pending');
  const current = snapshot?.simulation.id === simulationId ? snapshot : undefined;
  const latestOrder = pending ?? current?.orders[current.orders.length - 1];
  const portfolioFill = current?.transactions[current.transactions.length - 1];
  const tradeFill = latestOrder?.status === 'filled' ? current?.transactions.find(fill => fill.order_id === latestOrder.id) : undefined;
  return (
    <section aria-label="Connected historical practice" aria-busy={busy}>
      {page === 'trading' && orderTiming && <p className="fw-feedback">Queue one share, then advance the session. Compare the visible closing price with the opening price on your fill.</p>}
      {(loadError || error) && <div className="fw-panel">
        <p role="alert">{loadError || error}</p>
        <button type="button" className="fw-quiet" disabled={busy} onClick={() => {
          setError(''); setSnapshot(undefined); setRevision(value => value + 1);
        }}>Reload simulation</button>
      </div>}
      {notice && <p className="fw-feedback" role="status">{notice}</p>}
      {!loadError && (!simulations || (simulationId && !current)) && <PageLoading label="Loading connected practice…" />}
      {simulations && <div className="fw-panel fw-player-actions">
        {simulations.length > 0 && <label className="fw-field">Historical simulation
          <select value={simulationId} disabled={busy} onChange={event => {
            setNotice(''); setError(''); setSimulationId(event.target.value);
          }}>
            {simulations.map(item => <option key={item.id} value={item.id}>
              {datasets.find(dataset => dataset.id === item.dataset_id)?.label ?? item.dataset_id} · {item.current_session}
            </option>)}
          </select>
        </label>}
        {page === 'trading' && datasets.length > 0 && <label className="fw-field">Start a dataset
          <select value={datasetId} disabled={busy} onChange={event => setDatasetId(event.target.value)}>
            {datasets.map(item => <option key={item.id} value={item.id}>{item.label}{item.synthetic ? ' (example data)' : ''}</option>)}
          </select>
        </label>}
        {page === 'trading' && datasets.length > 0 && <button type="button" className="fw-button" disabled={busy} onClick={start}>Open dataset account</button>}
        {page === 'trading' && !datasets.length && <p>Import a historical dataset into FastAPI to start a practice account.</p>}
        {page === 'portfolio' && !simulations.length && <p>Open Trade Lab to start a connected simulation.</p>}
      </div>}
      {page === 'portfolio' && portfolioFill && <LatestTrade fill={portfolioFill} />}
      {current && page === 'portfolio' && <PortfolioView simulation={current.simulation} portfolio={current.portfolio} performance={current.performance} />}
      {current && page === 'trading' && <section className="fw-panel" aria-label="Order entry">
        <h2>Historical practice account</h2>
        <p>Session {current.simulation.current_session} · Virtual cash {formatUSD(Number(current.portfolio.cash))}</p>
        <TradeProgress order={latestOrder} />
        {tradeFill && <LatestTrade fill={tradeFill} onPortfolio={onReflect} />}
        <form onSubmit={queue} className="fw-player-actions">
          <fieldset disabled={busy || current.simulation.status !== 'active'}>
            <label className="fw-field">Symbol
              <select value={selectedSymbol ?? ''} onChange={event => setSymbol(event.target.value)}>
                {current.simulation.symbols.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
            {quote && <p>Visible closing price {formatUSD(Number(quote.close))} on {quote.session_date}</p>}
            {quoteError && <p role="status">Closing price unavailable. {quoteError}</p>}
            <label className="fw-field">Side
              <select value={side} onChange={event => setSide(event.target.value === 'sell' ? 'sell' : 'buy')}>
                <option value="buy">Buy</option><option value="sell">Sell</option>
              </select>
            </label>
            <label className="fw-field">Whole shares
              <input type="number" required min={1} max={1000000} step={1} value={quantity} onChange={event => setQuantity(event.target.value)} />
            </label>
            <button type="submit" className="fw-button" disabled={Boolean(pending)}>Queue order</button>
          </fieldset>
        </form>
        <div className="fw-player-actions">
          <button type="button" className="fw-button" disabled={busy || current.simulation.status !== 'active'} onClick={advance}>Advance session</button>
          {!tradeFill && <button type="button" className="fw-quiet" disabled={busy} onClick={onReflect}>View Portfolio</button>}
        </div>
        {current.orders.length > 0 && <section aria-label="Orders"><h3>Orders</h3><ul>
          {[...current.orders].reverse().map(order => <li key={order.id}>
            {order.side.toUpperCase()} {order.quantity} {order.symbol} · {order.status}
            {order.execution_price && ` at ${formatUSD(Number(order.execution_price))}`}
            {order.rejection_code && ` · ${order.rejection_code.replace(/_/g, ' ')}`}
          </li>)}
        </ul></section>}
      </section>}
      {current && page === 'portfolio' && current.transactions.length > 0 && <section className="fw-panel" aria-label="Trade history">
        <h2>Trade history</h2><ul>{[...current.transactions].reverse().map(fill => <li key={fill.id}>
          {fill.session_date} · {fill.side.toUpperCase()} {fill.quantity} {fill.symbol} at {formatUSD(Number(fill.price))}
        </li>)}</ul>
      </section>}
    </section>
  );
}

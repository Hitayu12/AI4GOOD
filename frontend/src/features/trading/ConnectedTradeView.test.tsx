import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiClient } from '../../api/client';
import { ConnectedTradeView } from './ConnectedTradeView';

afterEach(() => vi.unstubAllGlobals());

it('queues and fills a connected order and uses the same simulation in Portfolio after remount', async () => {
  localStorage.clear();
  let cursor = 1;
  let orderStatus: 'pending' | 'filled' | undefined;
  const simulation = () => ({
    id: 'connected-1', dataset_id: 'example', symbols: ['AAPL'],
    start_session: '2024-01-02', end_session: '2024-01-04',
    current_session: cursor === 3 ? '2024-01-03' : '2024-01-02',
    initial_cash: '10000.00', status: 'active', version: cursor,
  });
  const order = () => ({
    id: 'order-1', side: 'buy', symbol: 'AAPL', quantity: 1, status: orderStatus,
    execution_price: cursor === 3 ? '105.00' : null,
  });
  const fetchApi = vi.fn(async (url: string, init: RequestInit) => {
    const path = url.replace('/api/v1', '');
    const base = '/simulations/connected-1';
    if (path === '/simulations') return Response.json({ items: [simulation()] });
    if (path === '/datasets') return Response.json({ items: [{
      id: 'example', label: 'Sample market', synthetic: true, session_dates: ['2024-01-02', '2024-01-04'],
    }] });
    if (path === base) return Response.json(simulation());
    if (path === base + '/orders' && init.method === 'POST') {
      expect(JSON.parse(String(init.body))).toEqual({ symbol: 'AAPL', quantity: 1, side: 'buy', expected_version: 1 });
      expect(new Headers(init.headers).get('Idempotency-Key')).toBe('trade-lab.order.1.AAPL.buy.1');
      cursor = 2;
      orderStatus = 'pending';
      return Response.json({ simulation: simulation(), order: order() });
    }
    if (path === base + '/advance') {
      expect(JSON.parse(String(init.body))).toEqual({ expected_version: 2 });
      cursor = 3;
      orderStatus = 'filled';
      return Response.json({ simulation: simulation(), order_results: [order()] });
    }
    if (path === base + '/orders') return Response.json({ items: orderStatus ? [order()] : [] });
    if (path === base + '/transactions') return Response.json({ items: cursor === 3 ? [{
      id: 'transaction-1', order_id: 'order-1', gross_amount: '105.00', session_date: '2024-01-03', side: 'buy', symbol: 'AAPL', quantity: 1, price: '105.00',
    }] : [] });
    if (path === base + '/portfolio') return Response.json({
      as_of_session: simulation().current_session, cash: cursor === 3 ? '9895.00' : '10000.00',
      positions: cursor === 3 ? [{
        symbol: 'AAPL', quantity: 1, cost_basis: '105.00', market_price: '110.00', market_value: '110.00', unrealized_pnl: '5.00',
      }] : [],
      realized_pnl: '0.00', unrealized_pnl: cursor === 3 ? '5.00' : '0.00', total_equity: cursor === 3 ? '10005.00' : '10000.00',
    });
    if (path === base + '/performance') return Response.json({
      initial_cash: '10000.00', total_return_pct: cursor === 3 ? '0.05' : '0.00',
      equity_curve: [{ session_date: simulation().current_session, total_equity: cursor === 3 ? '10005.00' : '10000.00' }],
    });
    if (path === base + '/market-data/AAPL') return Response.json({ items: [{ close: '100.00', session_date: simulation().current_session }] });
    throw new Error(`Unexpected API call: ${path}`);
  });
  vi.stubGlobal('fetch', fetchApi);
  const api = new ApiClient({ fixtureMode: false });
  api.setToken('learner-token');
  const props = { api, accountId: 'learner', orderTiming: true, onReflect: vi.fn() };
  const current = render(<ConnectedTradeView {...props} page="trading" />);
  await screen.findByText(/Compare the visible closing price/);
  fireEvent.click(await screen.findByRole('button', { name: 'Queue order' }));
  await screen.findByText('BUY 1 AAPL · pending');
  expect(screen.getByText('Advance session', { selector: 'li' })).toHaveAttribute('aria-current', 'step');
  fireEvent.click(screen.getByRole('button', { name: 'Advance session' }));
  await screen.findByText('BUY 1 AAPL · filled at $105.00');
  expect(screen.getByText('Filled', { selector: 'li' })).toHaveAttribute('aria-current', 'step');
  expect(screen.getByText(/Virtual cash decreased by \$105.00/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View in Portfolio' }));
  expect(props.onReflect).toHaveBeenCalledOnce();
  current.unmount();

  render(<ConnectedTradeView {...props} page="portfolio" />);
  await screen.findByText('2024-01-03 · BUY 1 AAPL at $105.00');
  expect(screen.getByRole('heading', { name: 'Latest trade' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Historical simulation' })).toHaveValue('connected-1');
});

import type { Order, Transaction } from '../../api/types';
import { formatUSD } from '../portfolio/portfolioUtils';

export function LatestTrade({ fill, onPortfolio }: { fill: Transaction; onPortfolio?: () => void }) {
  const cashChange = Number(fill.gross_amount) * (fill.side === 'buy' ? -1 : 1);
  const side = fill.side === 'buy' ? 'Bought' : 'Sold';
  return (
    <section className="fw-panel fw-trade-guide" aria-label="Latest trade">
      <div>
        <h2>Latest trade</h2>
        <p>{side} {fill.quantity} {fill.symbol} at {formatUSD(Number(fill.price))} per share</p>
      </div>
      <p>{fill.session_date} · Virtual cash {cashChange < 0 ? 'decreased' : 'increased'} by {formatUSD(Math.abs(cashChange))}</p>
      {onPortfolio && <button type="button" className="fw-button" onClick={onPortfolio}>View in Portfolio</button>}
    </section>
  );
}

export function TradeProgress({ order }: { order?: Order | null }) {
  const state = order?.status;
  const finished = state === 'filled' || state === 'rejected';
  return (
    <div className="fw-order-progress">
      <ol aria-label="Order progress" className="fw-trade-steps">
        <li data-done={Boolean(order)} aria-current={!order ? 'step' : undefined}>{order ? 'Queued' : 'Queue order'}</li>
        <li data-done={finished} aria-current={state === 'pending' ? 'step' : undefined}>Advance session</li>
        <li data-done={state === 'filled'} aria-current={finished ? 'step' : undefined}>
          {state === 'rejected' ? 'Rejected' : state === 'filled' ? 'Filled' : 'Review fill'}
        </li>
      </ol>
      <p>{state === 'pending'
        ? 'Advance one session to see whether the order fills at the next opening price.'
        : state === 'rejected'
          ? 'Order rejected. You can review the reason below and try another order.'
          : state === 'filled'
            ? 'Your trade filled at the session’s opening price.'
            : 'Choose a stock and queue a practice order. The next opening price appears after you advance.'}</p>
    </div>
  );
}

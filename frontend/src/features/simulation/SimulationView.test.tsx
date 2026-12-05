import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SimulationView from './SimulationView';
import { SimulationService } from './simulationService';
import {
  FIXTURE_DATASET_ID,
  INITIAL_SIMULATION_FIXTURE,
  REPLAY_ERA_PRESETS,
  filterVisibleMarketData,
} from './simulationFixtures';
import { Simulation } from './simulationTypes';
import { loadAuraState, saveAuraState } from '../aura/auraService';

function localTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

describe('SimulationView Component', () => {
  // Test 1: Dataset metadata and limitation disclosure render properly
  it('1. verifies dataset metadata, real/synthetic badge, symbol universe, and limitation disclosure render properly', () => {
    render(<SimulationView />);

    // Dataset label
    expect(screen.getByTestId('dataset-label')).toHaveTextContent(
      'US S&P 500 Sample 2024 (Verified No Corporate Actions)'
    );

    // Real vs Synthetic badge
    const badge = screen.getByTestId('dataset-type-badge');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent(/Verified Real Historical Data \(No Corporate Actions\)/i);

    // Source
    expect(screen.getByTestId('dataset-source')).toHaveTextContent('Authoritative Daily Market Price Archive');

    // Dataset ID
    expect(screen.getByTestId('dataset-id')).toHaveTextContent(FIXTURE_DATASET_ID);

    // Symbol universe
    const symbolUniverse = screen.getByTestId('symbol-universe');
    expect(symbolUniverse).toBeInTheDocument();
    expect(screen.getByTestId('symbol-badge-AAPL')).toHaveTextContent('AAPL');
    expect(screen.getByTestId('symbol-badge-MSFT')).toHaveTextContent('MSFT');
    expect(screen.getByTestId('symbol-badge-SPY')).toHaveTextContent('SPY');

    // Price-only limitation disclosure
    const disclosure = screen.getByTestId('limitation-disclosure');
    expect(disclosure).toBeInTheDocument();
    expect(disclosure).toHaveTextContent(/Practice Rules:/i);
    expect(disclosure).toHaveTextContent(/daily open, high, low, close, and volume/i);
    expect(disclosure).toHaveTextContent(/dividends and stock splits/i);
    expect(disclosure).toHaveTextContent(/options execution are excluded/i);
    expect(screen.getByText(/Price History & Order Log/i)).toBeInTheDocument();
  });

  // Test 2: Teen HUD shows current session, Day X / N, Net Worth, Cash Left, and Streak without dev clutter
  it('2. verifies teen HUD shows Day X / N, Net Worth, Cash Left, and Streak without dev badges', () => {
    render(<SimulationView />);

    const banner = screen.getByTestId('time-cursor-banner');
    expect(banner).toBeInTheDocument();

    // Current session date & UTC close timestamp
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
    expect(screen.getByTestId('cursor-current-time')).toHaveTextContent('2024-01-02T21:00:00Z');

    // Teen HUD metrics
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 1 / 5');
    expect(screen.getByTestId('hud-net-worth')).toHaveTextContent('Net Worth:');
    expect(screen.getByTestId('hud-cash-left')).toHaveTextContent('Cash Left:');
    expect(screen.getByTestId('hud-streak')).toHaveTextContent('0 Streak');

    // Dev badges removed
    expect(screen.queryByText('Curriculum Time Cursor')).toBeNull();
    expect(screen.queryByTestId('simulation-version')).toBeNull();
    expect(screen.queryByText('Active')).toBeNull();
  });

  // Test 3: "Next Day →" updates the cursor and advances the simulation
  it('3. verifies "Next Day →" updates the cursor to next session and calls onAdvance with incremented version', async () => {
    const onAdvanceSpy = vi.fn();
    render(<SimulationView onAdvance={onAdvanceSpy} />);

    // Initial state check
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 1 / 5');

    // Click "Next Day →"
    const advanceBtn = screen.getByTestId('advance-session-btn');
    expect(advanceBtn).toHaveTextContent('Next Day →');
    expect(advanceBtn).not.toBeDisabled();
    fireEvent.click(advanceBtn);

    // After advance
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-03');
    });

    expect(screen.getByTestId('cursor-current-time')).toHaveTextContent('2024-01-03T21:00:00Z');
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 2 / 5');
    expect(onAdvanceSpy).toHaveBeenCalledTimes(1);
    expect(onAdvanceSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        current_session: '2024-01-03',
        version: 2,
        status: 'active',
      })
    );
  });

  // Test 4: Market data table/chart only shows sessions up to the current cursor (no future prices)
  it('4. strictly enforces zero-lookahead: market data table only shows sessions up to current cursor', async () => {
    render(<SimulationView />);

    // At initial cursor 2024-01-02:
    // 2024-01-02 row MUST be in the table
    await waitFor(() => {
      expect(screen.getByTestId('market-data-row-2024-01-02')).toBeInTheDocument();
    });

    // 2024-01-03, 2024-01-04, 2024-01-05 MUST NOT be in the table
    expect(screen.queryByTestId('market-data-row-2024-01-03')).toBeNull();
    expect(screen.queryByTestId('market-data-row-2024-01-04')).toBeNull();
    expect(screen.queryByTestId('market-data-row-2024-01-05')).toBeNull();

    // Locked banner and placeholders must be present
    const lockBanner = screen.getByTestId('future-data-locked-banner');
    expect(lockBanner).toBeInTheDocument();
    expect(lockBanner).toHaveTextContent(/Future prices stay locked until you advance/i);
    expect(screen.getByTestId('locked-session-2024-01-03')).toBeInTheDocument();
    expect(screen.getByTestId('locked-session-2024-01-04')).toBeInTheDocument();

    // Now advance to 2024-01-03
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    // 2024-01-03 row MUST NOW appear
    await waitFor(() => {
      expect(screen.getByTestId('market-data-row-2024-01-03')).toBeInTheDocument();
    });

    // 2024-01-02 is still visible as historical
    expect(screen.getByTestId('market-data-row-2024-01-02')).toBeInTheDocument();

    // 2024-01-04 is STILL NOT in the table
    expect(screen.queryByTestId('market-data-row-2024-01-04')).toBeNull();
    expect(screen.getByTestId('locked-session-2024-01-04')).toBeInTheDocument();
  });

  // Test 5: Advancing a completed simulation displays the appropriate completed status/rank and disables further advances
  it('5. disables advance button when simulation status is completed and displays completion rank', async () => {
    const completedSim: Simulation = {
      ...INITIAL_SIMULATION_FIXTURE,
      id: 'sim_completed_test',
      current_session: '2024-01-08',
      current_time: '2024-01-08T21:00:00Z',
      status: 'completed',
      version: 5,
    };

    const service = new SimulationService([completedSim]);
    render(<SimulationView service={service} initialSimulations={[completedSim]} />);

    // Status badge must show Completed
    const statusBadge = screen.getByTestId('simulation-status-badge');
    expect(statusBadge).toHaveTextContent('Completed');
    expect(screen.getByTestId('completion-rank-badge')).toHaveTextContent(/Rank B/i);

    // Advance & skip buttons must be disabled
    const advanceBtn = screen.getByTestId('advance-session-btn');
    expect(advanceBtn).toBeDisabled();
    expect(advanceBtn).toHaveTextContent('Simulation Completed');
    expect(screen.getByTestId('skip-5-days-btn')).toBeDisabled();

    // Triggering click anyway (e.g. programmatically) does not advance
    fireEvent.click(advanceBtn);

    // Expect cursor to remain unchanged
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-08');
  });

  // Test 6: Time never advances automatically on mount
  it('6. verifies time NEVER advances automatically during page load or mount', async () => {
    const onAdvanceSpy = vi.fn();
    const service = new SimulationService([{ ...INITIAL_SIMULATION_FIXTURE }]);
    const advanceSpy = vi.spyOn(service, 'advanceSimulation');

    render(<SimulationView service={service} onAdvance={onAdvanceSpy} />);

    // Wait 100ms to ensure no timers or mount effects trigger an advance
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(advanceSpy).not.toHaveBeenCalled();
    expect(onAdvanceSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
    expect(screen.getByTestId('cursor-current-time')).toHaveTextContent('2024-01-02T21:00:00Z');
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 1 / 5');
  });

  // Additional Test 7: Starting cash validation and simulation creation
  it('7. validates starting cash bounds ($1,000 to $1,000,000,000; default $10,000.00) and creates new simulation', async () => {
    const service = new SimulationService();
    render(<SimulationView service={service} />);

    // Open create simulation panel
    const openBtn = screen.getByTestId('toggle-create-sim-btn');
    fireEvent.click(openBtn);

    const input = screen.getByTestId('starting-cash-input') as HTMLInputElement;
    expect(input.value).toBe('10000'); // defaults to $10,000.00

    const submitBtn = screen.getByTestId('submit-create-sim-btn');

    // Test bound: below $1,000
    fireEvent.change(input, { target: { value: '500' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Starting cash must be at least \$1,000.00/i)).toBeInTheDocument();

    // Test bound: above $1,000,000,000
    fireEvent.change(input, { target: { value: '2000000000' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Starting cash cannot exceed \$1,000,000,000.00/i)).toBeInTheDocument();

    // Valid input: $25,000
    fireEvent.change(input, { target: { value: '25000' } });
    fireEvent.click(submitBtn);

    // Modal closes and new simulation is active
    await waitFor(() => {
      expect(screen.queryByTestId('create-simulation-panel')).toBeNull();
    });

    expect(screen.getByText(/Initial Cash: \$25,000.00/i)).toBeInTheDocument();
  });

  // Additional Test 8: Switching / Resuming existing simulations
  it('8. allows switching and resuming existing simulations', async () => {
    const simA: Simulation = {
      ...INITIAL_SIMULATION_FIXTURE,
      id: 'sim_user_001',
      current_session: '2024-01-02',
      version: 1,
    };
    const simB: Simulation = {
      ...INITIAL_SIMULATION_FIXTURE,
      id: 'sim_user_002',
      current_session: '2024-01-04',
      current_time: '2024-01-04T21:00:00Z',
      version: 3,
    };

    const service = new SimulationService([simA, simB]);
    render(<SimulationView service={service} initialSimulations={[simA, simB]} />);

    // Initially simA is active
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 1 / 5');

    // Switch to simB via dropdown
    const select = screen.getByTestId('simulation-select');
    fireEvent.change(select, { target: { value: 'sim_user_002' } });

    // Expect cursor to reflect simB
    expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-04');
    expect(screen.getByTestId('cursor-current-time')).toHaveTextContent('2024-01-04T21:00:00Z');
    expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 3 / 5');
  });

  // Additional Test 9: Stale version 409 conflict error alert
  it('9. displays clear error alert on 409 stale version conflict', async () => {
    const service = new SimulationService();
    // Simulate stale version by modifying the simulation version in service out-of-band
    render(<SimulationView service={service} />);

    // Force an out-of-band mutation to create a 409 stale version
    const sim = await service.getSimulation(INITIAL_SIMULATION_FIXTURE.id);
    service.setSimulation({ ...sim, version: 99 });

    // User attempts to advance expecting version 1
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      const alert = screen.getByTestId('advance-error-alert');
      expect(alert).toBeInTheDocument();
      expect(alert).toHaveTextContent(/Version Conflict \(409\):/i);
      expect(alert).toHaveTextContent(/Expected version 1 does not match current simulation version 99/i);
    });
  });

  // Additional Test 10: Symbol picker changes active market data
  it('10. switches active symbol to MSFT and SPY and renders respective OHLCV data', async () => {
    render(<SimulationView />);

    // Default symbol AAPL
    expect(screen.getByTestId('symbol-picker-AAPL')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Viewing Symbol:/i)).toHaveTextContent('AAPL');

    // Switch to MSFT
    fireEvent.click(screen.getByTestId('symbol-picker-MSFT'));
    expect(screen.getByTestId('symbol-picker-MSFT')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Viewing Symbol:/i)).toHaveTextContent('MSFT');

    // Switch to SPY
    fireEvent.click(screen.getByTestId('symbol-picker-SPY'));
    expect(screen.getByTestId('symbol-picker-SPY')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Viewing Symbol:/i)).toHaveTextContent('SPY');
  });

  // Additional Test 11: Direct paper trading desk on Simulation tab (Buy and Sell)
  it('11. executes buy and sell paper trades directly within Simulation tab and updates holdings', async () => {
    render(<SimulationView />);

    // Check initial cash ($1,000,000.00 fixture default) and empty holdings
    expect(screen.getByText(/Cash Left:/i)).toBeInTheDocument();
    expect(screen.getAllByText(/\$1,000,000\.00/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/No stocks owned in this simulation yet/i)).toBeInTheDocument();

    // Buy 10 shares of AAPL
    const buyButton = screen.getByRole('button', { name: /Buy 10 AAPL/i });
    expect(buyButton).toBeInTheDocument();
    fireEvent.click(buyButton);

    // Trade confirmation modal should appear
    await waitFor(() => {
      expect(screen.getByTestId('trade-confirmation-modal')).toBeInTheDocument();
    });
    expect(screen.getByText(/You Bought/i)).toBeInTheDocument();

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /Close trade confirmation/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('trade-confirmation-modal')).toBeNull();

    // Verify holding table now shows AAPL with 10 shares and teen copy
    expect(screen.getByText(/Your Stocks/i)).toBeInTheDocument();
    expect(screen.getByText(/You own: 10 shares/i)).toBeInTheDocument();
    const holdingsTable = screen.getByLabelText(/Simulation Holdings Table/i);
    expect(holdingsTable).toBeInTheDocument();
    expect(holdingsTable).toHaveTextContent('AAPL');
    expect(holdingsTable).toHaveTextContent('10');

    // Now sell 1 share via quick sell button
    const sellOneBtn = screen.getByRole('button', { name: /Sell 1/i });
    fireEvent.click(sellOneBtn);

    // Form switches to sell 1
    const executeSellBtn = screen.getByRole('button', { name: /Sell 1 AAPL/i });
    fireEvent.click(executeSellBtn);

    // Confirmation appears
    await waitFor(() => {
      expect(screen.getByTestId('trade-confirmation-modal')).toBeInTheDocument();
      expect(screen.getByText(/You Sold/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Close trade confirmation/i }));

    // Remaining shares should be 9
    expect(holdingsTable).toHaveTextContent('9');
  });

  // Additional Test 12: Calendar extension allows extending simulation horizon
  it('12. allows extending calendar by +30 days when simulation reaches completed status', async () => {
    const completedSim: Simulation = {
      ...INITIAL_SIMULATION_FIXTURE,
      id: 'sim_completed_extend_test',
      current_session: '2024-01-08',
      current_time: '2024-01-08T21:00:00Z',
      status: 'completed',
      version: 5,
    };

    const service = new SimulationService([completedSim]);
    render(<SimulationView service={service} initialSimulations={[completedSim]} />);

    // Expect completed state and extension button
    expect(screen.getByTestId('simulation-status-badge')).toHaveTextContent('Completed');
    const extendBtn = screen.getByTestId('extend-calendar-btn');
    expect(extendBtn).toBeInTheDocument();

    // Click extend calendar
    fireEvent.click(extendBtn);

    // After extension, completed badge clears and Next Day button becomes enabled
    await waitFor(() => {
      expect(screen.queryByTestId('simulation-status-badge')).toBeNull();
    });

    const advanceBtn = screen.getByTestId('advance-session-btn');
    expect(advanceBtn).not.toBeDisabled();
    expect(advanceBtn).toHaveTextContent(/Next Day/i);
  });

  // Additional Test 13: Reset to Day 1 restores start session and active status
  it('13. resets simulation cursor and cash back to Day 1 via reset button', async () => {
    const service = new SimulationService();
    render(<SimulationView service={service} />);

    // Advance to 2024-01-03
    fireEvent.click(screen.getByTestId('advance-session-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-03');
    });

    // Click Reset Run
    const resetBtn = screen.getByRole('button', { name: /Reset Run/i });
    fireEvent.click(resetBtn);

    // Cursor resets to 2024-01-02
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
      expect(screen.getByTestId('hud-day-counter')).toHaveTextContent('Day 1 / 5');
    });
  });

  // Additional Test 14: Single accessible guide button opens Simulation overview modal
  it('14. renders a single Simulation guide button that opens the overview modal', () => {
    render(<SimulationView />);

    const guideBtn = screen.getByRole('button', { name: 'What is Simulation Tab?' });
    expect(guideBtn).toBeInTheDocument();

    fireEvent.click(guideBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  // Additional Test 15: Sell Position stages order with banner and focuses trade ticket
  it('15. stages sell order with confirmation banner when Sell Position is clicked', () => {
    render(<SimulationView />);

    // Buy 5 shares of AAPL first so a holding exists
    const qtyInput = screen.getByLabelText(/Shares:/i);
    fireEvent.change(qtyInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Buy 5 AAPL/i }));
    fireEvent.click(screen.getByRole('button', { name: /Got it/i }));

    // Click Sell Position in holdings table
    const sellPositionBtn = screen.getByRole('button', { name: /Sell Position/i });
    fireEvent.click(sellPositionBtn);

    expect(screen.getByText(/Sell order staged: 5 shares of AAPL/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sell 5 AAPL/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Simulation Paper Trading Desk/i)).toHaveFocus();
  });

  // Additional Test 16: Prediction accuracy persists across stock switches and reloads
  it('16. persists prediction win/loss accuracy in localStorage across stock switches and reloads', async () => {
    localStorage.clear();
    const scope = 'test-prediction-persist';
    const service = new SimulationService();
    const { unmount } = render(<SimulationView service={service} storageScope={scope} />);

    // Make a prediction and advance
    fireEvent.click(screen.getByRole('button', { name: /Higher/i }));
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      expect(screen.getByText(/\/1 won/i)).toBeInTheDocument();
    });

    // Switch stock to MSFT — counter should not reset
    fireEvent.click(screen.getByTestId('symbol-picker-MSFT'));
    expect(screen.getByText(/\/1 won/i)).toBeInTheDocument();

    // Unmount and remount with same storageScope — counter should persist from localStorage
    unmount();
    render(<SimulationView storageScope={scope} />);
    expect(screen.getByText(/\/1 won/i)).toBeInTheDocument();
  });

  // Additional Test 17: Extending by +30 days updates dataset provenance badge and disclosure
  it('17. updates dataset provenance badge and disclosure when extending calendar by +30 days', async () => {
    const service = new SimulationService();
    render(<SimulationView service={service} />);

    expect(screen.getByTestId('dataset-type-badge')).toHaveTextContent(
      /Verified Real Historical Data \(No Corporate Actions\)/i
    );

    fireEvent.click(screen.getByRole('button', { name: /\+30 Days/i }));

    await waitFor(() => {
      expect(screen.getByTestId('dataset-type-badge')).toHaveTextContent(
        /Historical \+ Practice Extension \(No Corporate Actions\)/i
      );
    });

    expect(screen.getByTestId('simulated-extension-notice')).toHaveTextContent(/prices after 2024-01-08 are simulated/i);
    expect(screen.getByTestId('limitation-disclosure')).toHaveTextContent(/Practice Extension Active/i);
  });

  // Additional Test 18: Starting a new simulation or resetting resets prediction streak/score
  it('18. resets prediction streak and score when creating a new simulation or resetting a run', async () => {
    localStorage.clear();
    const scope = 'test-prediction-reset';
    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    // Make a prediction and advance so predictions becomes 1
    fireEvent.click(screen.getByRole('button', { name: /Higher/i }));
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      expect(screen.getByText(/\/1 won/i)).toBeInTheDocument();
    });

    // Create a new simulation run — prediction score/streak should reset (0 predictions, 0 Streak)
    fireEvent.click(screen.getByTestId('toggle-create-sim-btn'));
    fireEvent.click(screen.getByTestId('submit-create-sim-btn'));

    await waitFor(() => {
      expect(screen.queryByText(/\d+\/\d+ won/i)).toBeNull();
      expect(screen.getByTestId('hud-streak')).toHaveTextContent('0 Streak');
    });

    // Make a prediction in the new run — should start at /1 won (not carry over /2 won)
    fireEvent.click(screen.getByRole('button', { name: /Higher/i }));
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      expect(screen.getByText(/\/1 won/i)).toBeInTheDocument();
    });

    // Reset the run — score/streak should reset again
    fireEvent.click(screen.getByRole('button', { name: /Reset Run/i }));

    await waitFor(() => {
      expect(screen.queryByText(/\d+\/\d+ won/i)).toBeNull();
      expect(screen.getByTestId('hud-streak')).toHaveTextContent('0 Streak');
    });
  });

  // Additional Test 19: Max Buy does not force 1 when 0 shares are affordable
  it('19. sets Max Buy to 0 (never forcing 1) when cash is insufficient for 1 share', () => {
    const lowCashSim: Simulation = {
      ...INITIAL_SIMULATION_FIXTURE,
      id: 'sim_low_cash',
      initial_cash: 10_000, // $100.00 (< AAPL $184.53)
    };

    render(<SimulationView initialSimulations={[lowCashSim]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Max Buy' }));
    const qtyInput = screen.getByLabelText(/Shares:/i) as HTMLInputElement;
    expect(qtyInput.value).toBe('0');
    expect(screen.getByText(/Not enough cash to buy 1 share/i)).toBeInTheDocument();
  });

  // Additional Test 20: MarketReplayChart hover delta compares hovered bar against previous bar
  it('20. compares hovered chart bar against its immediate prior bar instead of second-to-last bar', async () => {
    render(<SimulationView />);

    // Advance twice so 3 bars are visible:
    // 2024-01-02 close 184.53
    // 2024-01-03 close 183.15 (delta vs Jan 2 = -1.38)
    // 2024-01-04 close 180.82 (delta vs Jan 3 = -2.33)
    fireEvent.click(screen.getByTestId('advance-session-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-03');
    });
    fireEvent.click(screen.getByTestId('advance-session-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-04');
    });

    // Default latest delta (Jan 4 vs Jan 3) = -2.33
    expect(screen.getByTestId('chart-delta-pill')).toHaveTextContent('-2.33');

    // Hover Jan 3 bar (index 1) -> should compare Jan 3 (183.15) against Jan 2 (184.53) = -1.38
    const hitJan3 = screen.getByTestId('chart-hit-2024-01-03');
    fireEvent.mouseEnter(hitJan3.parentElement!);
    expect(screen.getByTestId('chart-delta-pill')).toHaveTextContent('-1.38');
  });

  // Additional Test 21: Skip 5 Days advances cleanly to completion and shows Run Target & Rank
  it('21. skips up to 5 days cleanly without future leakage and displays Run Target & Rank on completion', async () => {
    const service = new SimulationService();
    render(<SimulationView service={service} />);

    fireEvent.click(screen.getByTestId('skip-5-days-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-08');
      expect(screen.getByTestId('simulation-status-badge')).toHaveTextContent('Completed');
    });

    expect(screen.getByTestId('completion-rank-badge')).toHaveTextContent(/Rank B/i);
    expect(screen.getByTestId('run-target-summary')).toHaveTextContent(/Run Target:/i);
  });

  // Pillar 1 & 2 Test 22: Aura wager win/loss updates points and disables unaffordable chips
  it('22. settles Aura prediction wagers on advance, disables unaffordable chips, and resets wager if balance drops', async () => {
    localStorage.clear();
    const scope = 'test-aura-wager';
    const baseAura = loadAuraState(scope);
    const today = localTodayISO();
    saveAuraState(
      {
        ...baseAura,
        points: 60,
        quests: baseAura.quests.map((q) =>
          q.id === 'quest-sim' ? { ...q, completed: true, lastCompletedDate: today } : q
        ),
      },
      scope
    );

    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    // 100 Aura chip exceeds 60 Aura balance -> disabled
    expect(screen.getByTestId('wager-chip-100')).toBeDisabled();
    expect(screen.getByTestId('wager-chip-50')).not.toBeDisabled();
    expect(screen.getByTestId('replay-aura-balance')).toHaveTextContent('60 Aura');

    // Wager 50 Aura on AAPL Lower (2024-01-02 184.53 -> 2024-01-03 183.15: win!)
    fireEvent.click(screen.getByTestId('wager-chip-50'));
    fireEvent.click(screen.getByRole('button', { name: /Lower/i }));
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('wager-feedback-banner')).toHaveTextContent(/Won \+50 Aura from wager!/i);
    });
    expect(loadAuraState(scope).points).toBe(110);
    expect(screen.getByTestId('replay-aura-balance')).toHaveTextContent('110 Aura');

    // Now 100 Aura chip is affordable! Wager 100 Aura on AAPL Higher (2024-01-03 183.15 -> 2024-01-04 180.82: loss!)
    expect(screen.getByTestId('wager-chip-100')).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('wager-chip-100'));
    fireEvent.click(screen.getByRole('button', { name: /Higher/i }));
    fireEvent.click(screen.getByTestId('advance-session-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('wager-feedback-banner')).toHaveTextContent(/Lost 100 Aura on call/i);
    });
    expect(loadAuraState(scope).points).toBe(10);
    // Wager resets safely to Free (0) and paid chips are disabled
    expect(screen.getByTestId('wager-chip-0')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('wager-chip-25')).toBeDisabled();
    expect(screen.getByTestId('wager-chip-50')).toBeDisabled();
    expect(screen.getByTestId('wager-chip-100')).toBeDisabled();
  });

  // Pillar 1 & 2 Test 23: Unlockable historical market eras lock/unlock flow and zero-lookahead
  it('23. supports unlocking historical eras in Start New Run and enforces zero-lookahead for era runs', async () => {
    localStorage.clear();
    const scope = 'test-era-unlock';
    const baseAura = loadAuraState(scope);
    saveAuraState({ ...baseAura, points: 500, unlockedEras: [] }, scope);

    expect(REPLAY_ERA_PRESETS.map((e) => e.id)).toEqual([
      FIXTURE_DATASET_ID,
      'era-2020-crash',
      'era-2021-meme',
      'era-2022-bear',
    ]);

    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    fireEvent.click(screen.getByTestId('toggle-create-sim-btn'));
    expect(screen.getByTestId('era-selector')).toBeInTheDocument();

    // 2020 Crash (450 Aura) can be unlocked; 2021 Meme (600 Aura) is disabled
    const unlock2020Btn = screen.getByTestId('unlock-era-era-2020-crash');
    expect(unlock2020Btn).toHaveTextContent('Unlock for 450 Aura');
    expect(unlock2020Btn).not.toBeDisabled();
    expect(screen.getByTestId('unlock-era-era-2021-meme')).toBeDisabled();

    // Unlock 2020 COVID Crash & Bounce
    fireEvent.click(unlock2020Btn);

    await waitFor(() => {
      expect(screen.getByTestId('era-feedback-banner')).toHaveTextContent(/Unlocked.*2020 COVID Crash & Bounce/i);
    });
    expect(loadAuraState(scope).points).toBe(50);
    expect(loadAuraState(scope).unlockedEras).toContain('era-2020-crash');
    expect(screen.getByTestId('select-era-era-2020-crash')).toHaveAttribute('aria-pressed', 'true');

    // Start the unlocked 2020 Crash run
    fireEvent.click(screen.getByTestId('submit-create-sim-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2020-03-18');
    });
    expect(screen.getByTestId('active-era-badge')).toHaveTextContent(/2020 COVID Crash & Bounce/i);

    // Zero-lookahead check: only 2020-03-18 bar is visible initially
    const visibleSpyBars = filterVisibleMarketData('SPY', '2020-03-18', 'era-2020-crash');
    expect(visibleSpyBars).toHaveLength(1);
    expect(visibleSpyBars[0].session_date).toBe('2020-03-18');
    expect(screen.getByTestId('market-data-row-2020-03-18')).toBeInTheDocument();
    expect(screen.queryByTestId('market-data-row-2020-03-19')).toBeNull();
  });

  // Pillar 1 & 2 Test 24: Seed Cash Boost toggle consumes boost and adds +$2,500 starting cash
  it('24. applies Seed Capital Boost (+$2,500 Cash) and consumes one replayBoost when creating a run', async () => {
    localStorage.clear();
    const scope = 'test-seed-boost';
    const baseAura = loadAuraState(scope);
    saveAuraState({ ...baseAura, replayBoosts: 2 }, scope);

    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    fireEvent.click(screen.getByTestId('toggle-create-sim-btn'));
    const boostToggle = screen.getByTestId('seed-boost-toggle') as HTMLInputElement;
    expect(boostToggle).toBeInTheDocument();
    expect(screen.getByTestId('seed-boost-card')).toHaveTextContent(/Apply Seed Capital Boost \(\+\$2,500 Cash\)/i);

    fireEvent.click(boostToggle);
    expect(boostToggle.checked).toBe(true);

    fireEvent.click(screen.getByTestId('submit-create-sim-btn'));

    await waitFor(() => {
      expect(screen.queryByTestId('create-simulation-panel')).toBeNull();
    });
    expect(screen.getByText(/Initial Cash: \$12,500\.00/i)).toBeInTheDocument();
    expect(loadAuraState(scope).replayBoosts).toBe(1);
  });

  // Pillar 1 & 2 Test 25: S&P 500 benchmark HUD pill & Alpha Trophy +250 Aura Jackpot once per simulation ID
  it('25. tracks S&P 500 benchmark and awards Alpha Trophy +250 Aura Jackpot once per simulation ID when beating SPY', async () => {
    localStorage.clear();
    const scope = 'test-sp500-alpha';
    const baseAura = loadAuraState(scope);
    const today = localTodayISO();
    saveAuraState(
      {
        ...baseAura,
        points: 100,
        quests: baseAura.quests.map((q) =>
          q.id === 'quest-sim' ? { ...q, completed: true, lastCompletedDate: today } : q
        ),
      },
      scope
    );

    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    // Buy max shares of NVDA on 2024-01-02 ($481.68 -> $522.53 on 2024-01-08, strongly beating SPY)
    fireEvent.click(screen.getByTestId('symbol-picker-NVDA'));
    fireEvent.click(screen.getByRole('button', { name: 'Max Buy' }));
    fireEvent.click(screen.getByRole('button', { name: /Buy \d+ NVDA/i }));
    fireEvent.click(screen.getByRole('button', { name: /Close trade confirmation/i }));

    const pointsBeforeSkip = loadAuraState(scope).points;

    // Skip to end of run (2024-01-08)
    fireEvent.click(screen.getByTestId('skip-5-days-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('simulation-status-badge')).toHaveTextContent('Completed');
    });

    expect(screen.getByTestId('hud-sp500-pill')).toHaveTextContent(/ahead 🏆/i);
    expect(screen.getByTestId('run-sp500-summary')).toHaveTextContent(/S&P 500 \(SPY\) Benchmark:/i);
    expect(screen.getByTestId('alpha-trophy-banner')).toHaveTextContent(/Alpha Trophy · \+250 Aura Jackpot/i);

    const updatedAura = loadAuraState(scope);
    expect(updatedAura.points).toBe(pointsBeforeSkip + 250);
    expect(updatedAura.learningAwards?.[`sim-alpha:${INITIAL_SIMULATION_FIXTURE.id}`]).toBe(250);

    // Resetting and completing again with the same simulation ID does not double-award
    fireEvent.click(screen.getByRole('button', { name: /Reset Run/i }));
    await waitFor(() => {
      expect(screen.getByTestId('cursor-current-session')).toHaveTextContent('2024-01-02');
    });
    fireEvent.click(screen.getByTestId('symbol-picker-NVDA'));
    fireEvent.click(screen.getByRole('button', { name: 'Max Buy' }));
    fireEvent.click(screen.getByRole('button', { name: /Buy \d+ NVDA/i }));
    fireEvent.click(screen.getByRole('button', { name: /Close trade confirmation/i }));
    fireEvent.click(screen.getByTestId('skip-5-days-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('simulation-status-badge')).toHaveTextContent('Completed');
    });
    expect(loadAuraState(scope).points).toBe(pointsBeforeSkip + 250);
  });

  // Pillar 1 & 2 Test 26: S&P 500 behind indicator when trailing SPY
  it('26. shows trailing S&P 500 pill and withholds Alpha Trophy when Net Worth trails SPY', async () => {
    localStorage.clear();
    const scope = 'test-sp500-behind';
    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    // Hold 100% cash through 2024-01-08 while SPY rises from 472.65 to 474.96
    fireEvent.click(screen.getByTestId('skip-5-days-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('simulation-status-badge')).toHaveTextContent('Completed');
    });

    expect(screen.getByTestId('hud-sp500-pill')).toHaveTextContent(/behind/i);
    expect(screen.getByTestId('run-sp500-summary')).toHaveTextContent(/Trailed S&P 500/i);
    expect(screen.queryByTestId('alpha-trophy-banner')).toBeNull();
  });

  // Pillar 1 & 2 Test 27: equippedChartTheme styling reflects live via storage events
  it('27. applies equippedChartTheme styling and updates live on storage events', () => {
    localStorage.clear();
    const scope = 'test-chart-theme';
    const baseAura = loadAuraState(scope);
    saveAuraState({ ...baseAura, equippedChartTheme: 'theme-cyber-neon' }, scope);

    render(<SimulationView storageScope={scope} />);

    const chart = screen.getByTestId('market-replay-chart');
    expect(chart).toHaveAttribute('data-chart-theme', 'theme-cyber-neon');
    expect(screen.getByTestId('chart-theme-badge')).toHaveTextContent(/Cyber Neon/i);

    // Switch theme in storage to theme-emerald-pro and dispatch storage event
    saveAuraState({ ...loadAuraState(scope), equippedChartTheme: 'theme-emerald-pro' }, scope);
    fireEvent(window, new Event('storage'));

    expect(screen.getByTestId('market-replay-chart')).toHaveAttribute('data-chart-theme', 'theme-emerald-pro');
    expect(screen.getByTestId('chart-theme-badge')).toHaveTextContent(/Wall St Emerald/i);
  });

  // Regression: Seed Cash Boost is NOT consumed when createSimulation fails or when starting cash is at max
  it('28. preserves replayBoost if createSimulation fails or starting cash is already at MAX_STARTING_CASH_USD', async () => {
    localStorage.clear();
    const scope = 'test-seed-boost-race';
    const baseAura = loadAuraState(scope);
    saveAuraState({ ...baseAura, replayBoosts: 2 }, scope);

    const service = new SimulationService();
    const createSpy = vi
      .spyOn(service, 'createSimulation')
      .mockRejectedValueOnce(new Error('Network error creating simulation'));

    render(<SimulationView service={service} storageScope={scope} />);

    fireEvent.click(screen.getByTestId('toggle-create-sim-btn'));
    const boostToggle = screen.getByTestId('seed-boost-toggle') as HTMLInputElement;
    fireEvent.click(boostToggle);
    expect(boostToggle.checked).toBe(true);

    // Failed create must NOT consume the boost
    fireEvent.click(screen.getByTestId('submit-create-sim-btn'));
    await waitFor(() => {
      expect(screen.getByText(/Network error creating simulation/i)).toBeInTheDocument();
    });
    expect(loadAuraState(scope).replayBoosts).toBe(2);

    // Max starting cash must NOT consume the boost either
    createSpy.mockRestore();
    fireEvent.change(screen.getByTestId('starting-cash-input'), {
      target: { value: '1000000000' },
    });
    fireEvent.click(screen.getByTestId('submit-create-sim-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('create-simulation-panel')).toBeNull();
    });
    expect(loadAuraState(scope).replayBoosts).toBe(2);
  });

  // Regression: Reset Run clears Prediction Wager back to Free (0)
  it('29. resets Prediction Wager to Free (0) when Reset Run is clicked', async () => {
    localStorage.clear();
    const scope = 'test-reset-wager';
    const baseAura = loadAuraState(scope);
    saveAuraState({ ...baseAura, points: 200 }, scope);

    const service = new SimulationService();
    render(<SimulationView service={service} storageScope={scope} />);

    fireEvent.click(screen.getByTestId('wager-chip-100'));
    expect(screen.getByTestId('wager-chip-100')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Reset Run/i }));
    await waitFor(() => {
      expect(screen.getByTestId('wager-chip-0')).toHaveAttribute('aria-pressed', 'true');
    });
    expect(screen.getByTestId('wager-chip-100')).toHaveAttribute('aria-pressed', 'false');
  });

  // Regression: filterVisibleMarketData returns [] for unknown/custom datasetId
  it('30. filterVisibleMarketData returns [] for unknown custom datasetId instead of falling back to Jan 2024', () => {
    expect(filterVisibleMarketData('AAPL', '2024-01-08', 'custom-nonexistent-dataset')).toEqual([]);
    expect(filterVisibleMarketData('AAPL', '2025-06-01', 'custom-nonexistent-dataset')).toEqual([]);
  });
});

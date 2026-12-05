import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DailyDropModal } from './DailyDropModal';
import { loadAuraState, saveAuraState, todayISO } from './auraService';

describe('DailyDropModal Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders modal when isOpen is true with 3 lucky cards', () => {
    const state = loadAuraState();
    render(<DailyDropModal isOpen={true} onClose={vi.fn()} auraState={state} />);

    expect(screen.getByTestId('daily-drop-modal')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-card-0')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-card-1')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-card-2')).toBeInTheDocument();
  });

  it('reveals chosen card, updates aura points, and invokes onAuraStateChange callback', () => {
    const state = loadAuraState();
    const handleChange = vi.fn();
    render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={handleChange}
      />
    );

    const card0 = screen.getByTestId('lucky-card-0');
    fireEvent.click(card0);

    expect(handleChange).toHaveBeenCalled();
    const updated = handleChange.mock.calls[0][0];
    expect(updated.points).toBeGreaterThan(state.points);
    expect(updated.lastLuckyDropDate).toBe(todayISO());
  });

  it('disables cards and shows notice if already claimed today', () => {
    const todayStr = todayISO();
    const claimedState = {
      ...loadAuraState(),
      lastLuckyDropDate: todayStr,
    };

    render(<DailyDropModal isOpen={true} onClose={vi.fn()} auraState={claimedState} />);
    expect(screen.getByTestId('lucky-card-0')).toBeDisabled();
    expect(screen.getByText(/Already claimed today!/i)).toBeInTheDocument();
  });

  it('correctly handles all roll probability tiers (Legendary, Epic, Rare, Common)', () => {
    // 1. Legendary roll: 0.01 -> 1% (< 3%)
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const state = loadAuraState();
    let updatedState: ReturnType<typeof loadAuraState> | undefined;

    const { unmount } = render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={(s) => {
          updatedState = s;
        }}
      />
    );

    fireEvent.click(screen.getByTestId('lucky-card-0'));
    expect(updatedState?.points).toBe(state.points + 2500);
    expect(updatedState?.multiplier).toBe(2.0);
    unmount();
    localStorage.clear();

    // 2. Epic roll: 0.08 -> 8% (< 15%)
    vi.spyOn(Math, 'random').mockReturnValue(0.08);
    const { unmount: unmountEpic } = render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={(s) => {
          updatedState = s;
        }}
      />
    );
    fireEvent.click(screen.getByTestId('lucky-card-1'));
    expect(updatedState?.points).toBe(state.points + 1000);
    expect(updatedState?.badges.find((b) => b.id === 'badge-lucky-bull')?.unlocked).toBe(true);
    unmountEpic();
    localStorage.clear();

    // 3. Rare roll: 0.25 -> 25% (< 40%)
    vi.spyOn(Math, 'random').mockReturnValue(0.25);
    const { unmount: unmountRare } = render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={(s) => {
          updatedState = s;
        }}
      />
    );
    fireEvent.click(screen.getByTestId('lucky-card-2'));
    expect(updatedState?.points).toBe(state.points + 500);
    expect(updatedState?.multiplier).toBe(1.75);
    unmountRare();
    localStorage.clear();

    // 4. Common roll: 0.75 -> 75% (>= 40%)
    vi.spyOn(Math, 'random').mockReturnValue(0.75);
    const { unmount: unmountCommon } = render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={(s) => {
          updatedState = s;
        }}
      />
    );
    fireEvent.click(screen.getByTestId('lucky-card-0'));
    expect(updatedState?.points).toBe(state.points + 250);
    unmountCommon();
  });

  it('prevents multiple picks on rapid clicks', () => {
    const state = loadAuraState();
    const handleChange = vi.fn();
    render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onAuraStateChange={handleChange}
      />
    );

    const card0 = screen.getByTestId('lucky-card-0');
    const card1 = screen.getByTestId('lucky-card-1');

    fireEvent.click(card0);
    fireEvent.click(card1);
    fireEvent.click(card0);

    // Only one pick should have been registered
    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('scopes reads/writes to accountId and uses local todayISO()', () => {
    vi.useFakeTimers();
    const localLateNight = new Date(2026, 11, 3, 23, 55, 0);
    vi.setSystemTime(localLateNight);
    vi.spyOn(Math, 'random').mockReturnValue(0.75); // Common +250

    const accountState = { ...loadAuraState('learner-42'), points: 100 };
    saveAuraState(accountState, 'learner-42');
    const guestState = { ...loadAuraState('guest'), points: 900 };
    saveAuraState(guestState, 'guest');

    const handleChange = vi.fn();
    render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={accountState}
        accountId="learner-42"
        onAuraStateChange={handleChange}
      />
    );

    fireEvent.click(screen.getByTestId('lucky-card-0'));

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        points: 350,
        lastLuckyDropDate: '2026-12-03',
      })
    );
    expect(loadAuraState('learner-42').points).toBe(350);
    expect(loadAuraState('learner-42').lastLuckyDropDate).toBe('2026-12-03');
    // Guest storage must remain untouched
    expect(loadAuraState('guest').points).toBe(900);
    expect(loadAuraState('guest').lastLuckyDropDate).toBeNull();
  });

  it('prevents double-claim when scoped localStorage already records todayISO()', () => {
    const todayStr = todayISO();
    const savedClaimed = { ...loadAuraState('learner-99'), points: 500, lastLuckyDropDate: todayStr };
    saveAuraState(savedClaimed, 'learner-99');

    const stalePropState = { ...loadAuraState('learner-99'), points: 500, lastLuckyDropDate: null };
    const handleChange = vi.fn();

    render(
      <DailyDropModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={stalePropState}
        accountId="learner-99"
        onAuraStateChange={handleChange}
      />
    );

    fireEvent.click(screen.getByTestId('lucky-card-0'));
    expect(handleChange).not.toHaveBeenCalled();
  });
});

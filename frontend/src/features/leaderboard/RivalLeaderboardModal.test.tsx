import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RivalLeaderboardModal } from './RivalLeaderboardModal';
import { loadAuraState } from '../aura/auraService';

describe('RivalLeaderboardModal Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders modal with Diamond Trader League title and user rank row', () => {
    const state = loadAuraState();
    render(<RivalLeaderboardModal isOpen={true} onClose={vi.fn()} auraState={state} />);

    expect(screen.getByTestId('rival-leaderboard-modal')).toBeInTheDocument();
    expect(screen.getByText(/Diamond Trader League/i)).toBeInTheDocument();
    expect(screen.getByTestId('user-rank-row')).toBeInTheDocument();
  });

  it('handles duel challenge button, awards +25 Aura once per rival, and shows notification', () => {
    const state = loadAuraState();
    const onUpdateAura = vi.fn();
    render(
      <RivalLeaderboardModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onUpdateAura={onUpdateAura}
      />
    );

    const duelButtons = screen.getAllByText(/⚔️ Duel/i);
    expect(duelButtons.length).toBeGreaterThan(0);
    fireEvent.click(duelButtons[0]);

    expect(screen.getByText(/Duel Challenge Sent/i)).toBeInTheDocument();
    expect(onUpdateAura).toHaveBeenCalledTimes(1);
    expect(onUpdateAura).toHaveBeenCalledWith(
      expect.objectContaining({ points: state.points + 25 })
    );
  });

  it('switches leaderboard rosters when tabs are clicked', () => {
    const state = loadAuraState();
    render(<RivalLeaderboardModal isOpen={true} onClose={vi.fn()} auraState={state} />);

    expect(screen.getByText('QuantumHedge_Bot')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /All-Time Hall of Fame/i }));
    expect(screen.getByText('BuffettJr_2026')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Collegiate Rivals/i }));
    expect(screen.getByText('SternBull_NYU')).toBeInTheDocument();
  });

  it('closes when close button is clicked', () => {
    const handleClose = vi.fn();
    const state = loadAuraState();
    render(<RivalLeaderboardModal isOpen={true} onClose={handleClose} auraState={state} />);

    const closeBtn = screen.getByTestId('close-leaderboard-btn');
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalled();
  });

  it('displays deterministic school rivalry standings when a school is selected in profile', () => {
    localStorage.setItem(
      'futureworth-profile-v1',
      JSON.stringify({ nickname: 'Rohan', school: 'rutgers', customSchool: '', stateCode: 'NJ', avatar: 'star', goal: 'mix' })
    );
    const state = { ...loadAuraState(), points: 200 };
    render(<RivalLeaderboardModal isOpen={true} onClose={vi.fn()} auraState={state} />);

    const rivalryBar = screen.getByTestId('school-rivalry-bar');
    expect(rivalryBar).toHaveTextContent(/Rutgers University is #1 in New Jersey/i);
  });

  it('persists dueledIds and scopes aura updates by accountId across modal reopens', () => {
    const accountId = 'user-42';
    const state = loadAuraState(accountId);
    const onUpdateAura = vi.fn();
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const { unmount } = render(
      <RivalLeaderboardModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={state}
        onUpdateAura={onUpdateAura}
        accountId={accountId}
      />
    );

    const duelButtons = screen.getAllByText(/⚔️ Duel/i);
    fireEvent.click(duelButtons[0]);

    expect(localStorage.getItem(`ai4good_rival_duels_v1:${accountId}`)).toContain('"rival-1":true');
    expect(localStorage.getItem(`ai4good_aura_state_v1:${accountId}`)).not.toBeNull();
    expect(localStorage.getItem('ai4good_aura_state_v1')).toBeNull();
    expect(dispatchSpy.mock.calls.some(([event]) => event.type === 'storage')).toBe(true);
    expect(dispatchSpy.mock.calls.some(([event]) => event.type === 'ai4good:aura-updated')).toBe(true);
    unmount();

    render(
      <RivalLeaderboardModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={onUpdateAura.mock.calls[0][0]}
        onUpdateAura={onUpdateAura}
        accountId={accountId}
      />
    );

    expect(screen.getByRole('button', { name: /✓ Dueled/i })).toBeDisabled();
  });
});

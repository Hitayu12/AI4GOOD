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
});

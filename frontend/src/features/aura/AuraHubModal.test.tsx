import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuraHubModal } from './AuraHubModal';
import { AuraState } from './auraTypes';
import { INITIAL_BADGES, INITIAL_QUESTS, todayISO } from './auraService';
import { soundFx } from '../gamification/soundFxService';
import * as confettiModule from '../../components/common/CelebrationConfetti';

describe('AuraHubModal Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const mockAuraState: AuraState = {
    points: 3450,
    streakDays: 3,
    lastClaimDate: null,
    multiplier: 1.5,
    tier: 'Market Rizzler ✨',
    level: 3,
    nextTierPoints: 5000,
    quests: INITIAL_QUESTS,
    badges: INITIAL_BADGES,
  };

  it('renders aura points, current prestige rank, and streak counter', () => {
    const onNavigateTab = vi.fn();
    const onUpdateAura = vi.fn();
    const onClose = vi.fn();

    render(
      <AuraHubModal
        isOpen={true}
        onClose={onClose}
        auraState={mockAuraState}
        onUpdateAura={onUpdateAura}
        onNavigateTab={onNavigateTab}
      />
    );

    expect(screen.getByText(/The Financial Aura Hub/i)).toBeInTheDocument();
    expect(screen.getByText(/3,450/i)).toBeInTheDocument();
    expect(screen.getByText(/Market Rizzler ✨/i)).toBeInTheDocument();
    expect(screen.getByText(/3-Day Streak/i)).toBeInTheDocument();
    expect(screen.getByText(/Practice quests/i)).toBeInTheDocument();
    expect(screen.getByText(/Aura Prestige Badges/i)).toBeInTheDocument();
  });

  it('allows claiming daily aura reward when not yet claimed today', () => {
    const onNavigateTab = vi.fn();
    const onUpdateAura = vi.fn();
    const onClose = vi.fn();

    render(
      <AuraHubModal
        isOpen={true}
        onClose={onClose}
        auraState={mockAuraState}
        onUpdateAura={onUpdateAura}
        onNavigateTab={onNavigateTab}
      />
    );

    const claimBtn = screen.getByRole('button', { name: /Claim Daily/i });
    expect(claimBtn).toBeInTheDocument();
    expect(claimBtn).not.toBeDisabled();

    fireEvent.click(claimBtn);

    expect(onUpdateAura).toHaveBeenCalledWith(
      expect.objectContaining({
        points: 3450 + Math.round(250 * 1.5),
        streakDays: 4,
      })
    );
    expect(screen.getByText(/AURA FARMED!/i)).toBeInTheDocument();
  });

  it('disables daily claim button if already claimed today', () => {
    const todayStr = todayISO();
    const claimedState: AuraState = {
      ...mockAuraState,
      lastClaimDate: todayStr,
    };

    render(
      <AuraHubModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={claimedState}
        onUpdateAura={vi.fn()}
        onNavigateTab={vi.fn()}
      />
    );

    const claimBtn = screen.getByRole('button', { name: /Daily Aura Claimed/i });
    expect(claimBtn).toBeDisabled();
  });

  it('navigates to quest target tab when Go button is clicked', () => {
    const onNavigateTab = vi.fn();
    const onClose = vi.fn();

    render(
      <AuraHubModal
        isOpen={true}
        onClose={onClose}
        auraState={mockAuraState}
        onUpdateAura={vi.fn()}
        onNavigateTab={onNavigateTab}
      />
    );

    // Click Go on the first quest (Paper Trade Spot Order -> 'trading')
    const goButtons = screen.getAllByRole('button', { name: /Go/i });
    expect(goButtons.length).toBeGreaterThan(0);
    fireEvent.click(goButtons[0]);

    expect(onClose).toHaveBeenCalled();
    expect(onNavigateTab).toHaveBeenCalledWith('trading');
  });

  it('closes on Escape key press or close button click', () => {
    const onClose = vi.fn();

    render(
      <AuraHubModal
        isOpen={true}
        onClose={onClose}
        auraState={mockAuraState}
        onUpdateAura={vi.fn()}
        onNavigateTab={vi.fn()}
      />
    );

    const closeButtons = screen.getAllByRole('button', { name: /Close Aura Hub/i });
    expect(closeButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('displays Shields and Cash Boosts counters in the header and renders the 7-day Streak Milestone Track', () => {
    render(
      <AuraHubModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={{
          ...mockAuraState,
          streakFreezes: 2,
          replayBoosts: 3,
          streakShieldUsed: true,
        }}
        onUpdateAura={vi.fn()}
        onNavigateTab={vi.fn()}
      />
    );

    expect(screen.getByTestId('header-streak-shields')).toHaveTextContent('2 Shields');
    expect(screen.getByTestId('header-cash-boosts')).toHaveTextContent('3 Cash Boosts');
    expect(screen.getByText(/Streak Shield saved your 3-day streak/i)).toBeInTheDocument();

    const track = screen.getByTestId('streak-milestone-track');
    expect(track).toBeInTheDocument();
    expect(within(track).getByTestId('streak-milestone-day-3')).toHaveTextContent(/Mystery Chest/i);
    expect(within(track).getByTestId('streak-milestone-day-5')).toHaveTextContent(/Shield Chest/i);
    expect(within(track).getByTestId('streak-milestone-day-7')).toHaveTextContent(/Mega Chest/i);
  });

  it('awards Day 7 Mega Chest (+500 Aura) when claiming the 7th streak day', () => {
    const onUpdateAura = vi.fn();
    render(
      <AuraHubModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={{
          ...mockAuraState,
          points: 1000,
          streakDays: 6,
          multiplier: 1.25,
        }}
        onUpdateAura={onUpdateAura}
        onNavigateTab={vi.fn()}
      />
    );

    const claimBtn = screen.getByRole('button', { name: /Claim Daily/i });
    fireEvent.click(claimBtn);

    const expectedEarned = Math.round(250 * 1.25) + 500;
    expect(onUpdateAura).toHaveBeenCalledWith(
      expect.objectContaining({
        points: 1000 + expectedEarned,
        streakDays: 7,
        multiplier: 1.5,
      })
    );
    expect(screen.getByText(/Mega Chest \+500 Bonus Aura/i)).toBeInTheDocument();
  });

  it('switches to Aura Shop tab, purchases items with chime & confetti, and equips/resets cosmetics', () => {
    const chimeSpy = vi.spyOn(soundFx, 'playLevelUpChime').mockImplementation(() => {});
    const confettiSpy = vi.spyOn(confettiModule, 'triggerConfetti').mockImplementation(() => {});
    const onUpdateAura = vi.fn();

    const { rerender } = render(
      <AuraHubModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={{
          ...mockAuraState,
          points: 700,
          purchasedItems: ['tuck-shades'],
          equippedTuckSkin: 'tuck-shades',
          unlockedEras: ['era-2020-crash'],
        }}
        onUpdateAura={onUpdateAura}
        onNavigateTab={vi.fn()}
      />
    );

    const shopTab = screen.getByRole('tab', { name: /Aura Shop/i });
    fireEvent.click(shopTab);

    const shopPanel = screen.getByTestId('aura-shop-panel');
    expect(within(shopPanel).getByText('Market Eras')).toBeInTheDocument();
    expect(within(shopPanel).getByText('Coach Tuck Skins')).toBeInTheDocument();
    expect(within(shopPanel).getByText('Chart Themes')).toBeInTheDocument();
    expect(within(shopPanel).getByText('Power-Ups')).toBeInTheDocument();

    // Owned skin shows Equipped; affordable unowned skin shows Buy; expensive skin is disabled
    expect(within(screen.getByTestId('shop-item-tuck-shades')).getByText('Equipped')).toBeInTheDocument();
    expect(within(screen.getByTestId('shop-item-era-2020-crash')).getByText('Owned')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('shop-item-tuck-crown')).getByRole('button', { name: /Buy/i })
    ).toBeDisabled();

    // Purchase Founder Hoodie Tuck (400 Aura)
    const buyHoodieBtn = within(screen.getByTestId('shop-item-tuck-hoodie')).getByRole('button', {
      name: /Buy • 400 Aura/i,
    });
    fireEvent.click(buyHoodieBtn);

    expect(chimeSpy).toHaveBeenCalledTimes(1);
    expect(confettiSpy).toHaveBeenCalledTimes(1);
    expect(onUpdateAura).toHaveBeenCalledWith(
      expect.objectContaining({
        points: 300,
        equippedTuckSkin: 'tuck-hoodie',
        purchasedItems: expect.arrayContaining(['tuck-shades', 'tuck-hoodie']),
      })
    );

    // Rerender with updated state and switch equipped skin back to tuck-shades, then reset to default
    const updatedState = onUpdateAura.mock.calls[0][0] as AuraState;
    rerender(
      <AuraHubModal
        isOpen={true}
        onClose={vi.fn()}
        auraState={updatedState}
        onUpdateAura={onUpdateAura}
        onNavigateTab={vi.fn()}
      />
    );

    const equipShadesBtn = within(screen.getByTestId('shop-item-tuck-shades')).getByRole('button', {
      name: /^Equip$/i,
    });
    fireEvent.click(equipShadesBtn);
    expect(onUpdateAura).toHaveBeenLastCalledWith(
      expect.objectContaining({
        equippedTuckSkin: 'tuck-shades',
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /Reset Tuck to Default/i }));
    expect(onUpdateAura).toHaveBeenLastCalledWith(
      expect.objectContaining({
        equippedTuckSkin: 'default',
      })
    );
  });
});

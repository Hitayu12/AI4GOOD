import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFETTI_EVENT_NAME } from '../../components/common/CelebrationConfetti';
import { soundFx } from '../gamification/soundFxService';
import { missions } from './campaign';
import { MissionPlayer } from './MissionPlayer';

describe('MissionPlayer', () => {
  const mission = missions[0];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Coach Tuck in every stage, fires sound effects, and triggers confetti on pass & completion', () => {
    const clickSpy = vi.spyOn(soundFx, 'playTactileClick').mockImplementation(() => {});
    const coinSpy = vi.spyOn(soundFx, 'playCoinPing').mockImplementation(() => {});
    const successSpy = vi.spyOn(soundFx, 'playSuccessChord').mockImplementation(() => {});
    const buzzerSpy = vi.spyOn(soundFx, 'playFailureBuzzer').mockImplementation(() => {});
    const levelUpSpy = vi.spyOn(soundFx, 'playLevelUpChime').mockImplementation(() => {});
    const confettiListener = vi.fn();
    window.addEventListener(CONFETTI_EVENT_NAME, confettiListener);

    const onCheckpoint = vi.fn();
    const onComplete = vi.fn();
    const onExit = vi.fn();
    const onNext = vi.fn();
    const onOpenLab = vi.fn();

    const { container } = render(
      <MissionPlayer
        mission={mission}
        onCheckpoint={onCheckpoint}
        onComplete={onComplete}
        onExit={onExit}
        onNext={onNext}
        onOpenLab={onOpenLab}
      />,
    );

    // Step 0: Tuck is present before picking, card has .fw-story-card, Tuck has .fw-tuck-bob
    expect(container.querySelector('.fw-story-card')).toBeInTheDocument();
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'idle');
    expect(screen.getByText('Coach Tuck')).toBeInTheDocument();

    // Selecting a choice plays click + coin ping and Tuck perks up
    fireEvent.click(screen.getByRole('radio', { name: mission.choices[1].label }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(coinSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'perk');

    // Hint reveals Tuck's hint inside role="status" and plays click
    fireEvent.click(screen.getByRole('button', { name: 'Get a hint' }));
    expect(clickSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent(mission.hint);
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'hint');

    // Advance to Step 1 (Observe)
    fireEvent.click(screen.getByRole('button', { name: 'Reveal the outcome' }));
    expect(clickSpy).toHaveBeenCalledTimes(3);
    expect(coinSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: 'Here’s what happened.' })).toBeInTheDocument();
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'observe');

    // Opening comparison plays tactile click
    const details = container.querySelector('details.fw-compare') as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(clickSpy).toHaveBeenCalledTimes(4);

    // Advance to Step 2 (Apply)
    fireEvent.click(screen.getByRole('button', { name: 'Try a new situation' }));
    expect(clickSpy).toHaveBeenCalledTimes(5);
    expect(screen.getByRole('heading', { name: 'Can you use it somewhere else?' })).toBeInTheDocument();
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'idle');

    // Wrong answer triggers buzzer + encourage mood
    const wrongIdx = mission.transfer.options.findIndex((_, i) => i !== mission.transfer.answer);
    fireEvent.click(screen.getByRole('radio', { name: mission.transfer.options[wrongIdx] }));
    expect(clickSpy).toHaveBeenCalledTimes(6);
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'perk');

    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    expect(buzzerSpy).toHaveBeenCalledTimes(1);
    expect(confettiListener).not.toHaveBeenCalled();
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'encourage');

    // Try again resets and plays click
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(clickSpy).toHaveBeenCalledTimes(7);

    // Right answer triggers success chord + 70-particle confetti + celebrate mood
    fireEvent.click(screen.getByRole('radio', { name: mission.transfer.options[mission.transfer.answer] }));
    expect(clickSpy).toHaveBeenCalledTimes(8);
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    expect(successSpy).toHaveBeenCalledTimes(1);
    expect(confettiListener).toHaveBeenCalledTimes(1);
    expect((confettiListener.mock.calls[0][0] as CustomEvent).detail).toEqual({ particleCount: 70 });
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'celebrate');

    // Finish mission triggers level-up chime + 95-particle confetti + Step 3 victory Tuck
    fireEvent.click(screen.getByRole('button', { name: 'Finish mission' }));
    expect(levelUpSpy).toHaveBeenCalledTimes(1);
    expect(confettiListener).toHaveBeenCalledTimes(2);
    expect((confettiListener.mock.calls[1][0] as CustomEvent).detail).toEqual({ particleCount: 95 });
    expect(onComplete).toHaveBeenCalledWith(1);
    expect(screen.getByRole('heading', { name: 'Mission complete.' })).toBeInTheDocument();
    expect(container.querySelector('.fw-tuck-bob')).toHaveAttribute('data-mood', 'celebrate');
    expect(screen.getByText(/Cash flow Badge · \+150 Aura/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play next mission' }));
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: mission.labLabel }));
    expect(onOpenLab).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole('button', { name: 'Exit mission' }));
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(11);

    window.removeEventListener(CONFETTI_EVENT_NAME, confettiListener);
  });
});

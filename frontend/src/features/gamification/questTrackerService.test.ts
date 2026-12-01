import { describe, it, expect, vi, beforeEach } from 'vitest';
import { questTracker, QUEST_COMPLETED_EVENT, BADGE_UNLOCKED_EVENT } from './questTrackerService';
import { loadAuraState, saveAuraState } from '../aura/auraService';

describe('QuestTrackerService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('records trade, completes trading quest, and unlocks Sigma Scalper badge', () => {
    const questListener = vi.fn();
    window.addEventListener(QUEST_COMPLETED_EVENT, questListener);

    questTracker.recordTrade();

    expect(questListener).toHaveBeenCalled();
    const eventDetail = questListener.mock.calls[0][0].detail;
    expect(eventDetail.questId).toBe('quest-trade');
    expect(eventDetail.earnedAura).toBeGreaterThan(0);

    const updated = loadAuraState();
    expect(updated.quests.find((q) => q.id === 'quest-trade')?.completed).toBe(true);

    window.removeEventListener(QUEST_COMPLETED_EVENT, questListener);
  });

  it('records quiz pass at 80%+, completes quiz quest, and unlocks badge on 100%', () => {
    const questListener = vi.fn();
    const badgeListener = vi.fn();
    window.addEventListener(QUEST_COMPLETED_EVENT, questListener);
    window.addEventListener(BADGE_UNLOCKED_EVENT, badgeListener);

    questTracker.recordQuiz(100);

    expect(questListener).toHaveBeenCalled();
    expect(badgeListener).toHaveBeenCalled();

    const updated = loadAuraState();
    expect(updated.quests.find((q) => q.id === 'quest-quiz')?.completed).toBe(true);
    expect(updated.badges.find((b) => b.id === 'badge-zero-leak')?.unlocked).toBe(true);

    window.removeEventListener(QUEST_COMPLETED_EVENT, questListener);
    window.removeEventListener(BADGE_UNLOCKED_EVENT, badgeListener);
  });

  it('ignores quiz scores below 80%', () => {
    const questListener = vi.fn();
    window.addEventListener(QUEST_COMPLETED_EVENT, questListener);

    questTracker.recordQuiz(75);
    expect(questListener).not.toHaveBeenCalled();

    window.removeEventListener(QUEST_COMPLETED_EVENT, questListener);
  });

  it('unlocks Diamond Hands badge after holding positions across 3+ simulation advances', () => {
    const badgeListener = vi.fn();
    window.addEventListener(BADGE_UNLOCKED_EVENT, badgeListener);

    // Advancing with no positions should not progress Diamond Hands
    questTracker.recordSimulationAdvance('sim-user', false);
    questTracker.recordSimulationAdvance('sim-user', false);
    questTracker.recordSimulationAdvance('sim-user', false);
    expect(loadAuraState('sim-user').badges.find((b) => b.id === 'badge-diamond-hands')?.unlocked).toBe(false);

    // Advancing without stored simulation positions should also not progress Diamond Hands
    questTracker.recordSimulationAdvance('no-pos-user');
    questTracker.recordSimulationAdvance('no-pos-user');
    questTracker.recordSimulationAdvance('no-pos-user');
    expect(loadAuraState('no-pos-user').badges.find((b) => b.id === 'badge-diamond-hands')?.unlocked).toBe(false);

    // Holding positions across 3 simulation sessions unlocks Diamond Hands
    questTracker.recordSimulationAdvance('sim-user', true);
    questTracker.recordSimulationAdvance('sim-user', true);
    expect(loadAuraState('sim-user').badges.find((b) => b.id === 'badge-diamond-hands')?.unlocked).toBe(false);

    questTracker.recordSimulationAdvance('sim-user', true);
    const updated = loadAuraState('sim-user');
    expect(updated.badges.find((b) => b.id === 'badge-diamond-hands')?.unlocked).toBe(true);
    expect(badgeListener).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ badgeId: 'badge-diamond-hands', earnedBonus: 750 }),
      })
    );

    window.removeEventListener(BADGE_UNLOCKED_EVENT, badgeListener);
  });

  it('unlocks Infinite Aura Mogul badge when total Aura reaches >= 10,000', () => {
    const badgeListener = vi.fn();
    window.addEventListener(BADGE_UNLOCKED_EVENT, badgeListener);

    const initial = loadAuraState('mogul-user');
    saveAuraState({ ...initial, points: 9850 }, 'mogul-user');

    questTracker.recordTrade('mogul-user');

    const updated = loadAuraState('mogul-user');
    expect(updated.badges.find((b) => b.id === 'badge-infinite-rizz')?.unlocked).toBe(true);
    expect(updated.points).toBeGreaterThanOrEqual(12500);
    expect(
      badgeListener.mock.calls.some((c) => c[0].detail.badgeId === 'badge-infinite-rizz')
    ).toBe(true);

    window.removeEventListener(BADGE_UNLOCKED_EVENT, badgeListener);
  });
});

import { loadAuraState, completeQuest, unlockBadge, saveAuraState } from '../aura/auraService';
import { AuraState } from '../aura/auraTypes';
import { soundFx } from './soundFxService';
import { triggerConfetti } from '../../components/common/CelebrationConfetti';

export const QUEST_COMPLETED_EVENT = 'ai4good:quest-completed';
export const BADGE_UNLOCKED_EVENT = 'ai4good:badge-unlocked';
export const LEVEL_UP_EVENT = 'ai4good:level-up';

export interface QuestEventDetail {
  questId: string;
  questTitle: string;
  earnedAura: number;
}

export interface BadgeEventDetail {
  badgeId: string;
  badgeTitle: string;
  earnedBonus: number;
}

export interface LevelUpEventDetail {
  newTier: string;
  newLevel: number;
}

class QuestTrackerService {
  private dispatchEvent<T>(name: string, detail: T): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    }
  }

  private checkLevelUp(oldState: AuraState, newState: AuraState): void {
    if (newState.level > oldState.level) {
      this.dispatchEvent<LevelUpEventDetail>(LEVEL_UP_EVENT, {
        newTier: newState.tier,
        newLevel: newState.level,
      });
      soundFx.playLevelUpChime();
      triggerConfetti({ particleCount: 100 });
    }
  }

  private tryUnlockBadge(
    state: AuraState,
    badgeId: string,
    badgeTitle: string,
    accountId?: string
  ): AuraState {
    const { updatedState, earnedBonus } = unlockBadge(state, badgeId, accountId);
    if (earnedBonus > 0) {
      this.dispatchEvent<BadgeEventDetail>(BADGE_UNLOCKED_EVENT, {
        badgeId,
        badgeTitle,
        earnedBonus,
      });
    }
    return updatedState;
  }

  private finalizeUpdate(oldState: AuraState, state: AuraState, accountId?: string): AuraState {
    let nextState = state;
    const hadInfiniteRizz = oldState.badges.find((b) => b.id === 'badge-infinite-rizz')?.unlocked ?? false;
    const infiniteRizzBadge = nextState.badges.find((b) => b.id === 'badge-infinite-rizz');

    if (nextState.points >= 10000 && infiniteRizzBadge && !infiniteRizzBadge.unlocked) {
      nextState = this.tryUnlockBadge(nextState, 'badge-infinite-rizz', 'Infinite Aura Mogul 👑', accountId);
    } else if (!hadInfiniteRizz && infiniteRizzBadge?.unlocked) {
      this.dispatchEvent<BadgeEventDetail>(BADGE_UNLOCKED_EVENT, {
        badgeId: 'badge-infinite-rizz',
        badgeTitle: 'Infinite Aura Mogul 👑',
        earnedBonus: infiniteRizzBadge.auraBonus,
      });
    }

    saveAuraState(nextState, accountId);
    this.checkLevelUp(oldState, nextState);
    return nextState;
  }

  private hasStoredSimulationPositions(accountId?: string): boolean {
    if (typeof window === 'undefined' || !accountId) return false;
    try {
      const raw = localStorage.getItem(`fw-practice:v1:market-replay:${accountId}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      const activeId = typeof parsed.activeSimulationId === 'string' ? parsed.activeSimulationId : '';
      const wallets = parsed.wallets && typeof parsed.wallets === 'object' ? parsed.wallets : null;
      if (!wallets) return false;
      const activeWallet = activeId && wallets[activeId] ? wallets[activeId] : null;
      const positions = activeWallet?.positions ?? [];
      return Array.isArray(positions) && positions.length > 0 && positions.some((p: { quantity?: number }) => Number(p?.quantity ?? 0) > 0);
    } catch {
      return false;
    }
  }

  /**
   * Called when a paper trade is placed or executed
   */
  public recordTrade(accountId?: string): void {
    const currentState = loadAuraState(accountId);
    let state = currentState;

    // Complete trading quest if not already complete
    const { updatedState: afterQuest, earnedAura } = completeQuest(state, 'quest-trade', accountId);
    if (earnedAura > 0) {
      state = afterQuest;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-trade',
        questTitle: 'Paper Trade Spot Order',
        earnedAura,
      });
      soundFx.playCoinPing();
      triggerConfetti({ particleCount: 60 });
    }

    // Unlock Sigma Scalper badge
    state = this.tryUnlockBadge(state, 'badge-sigma-scalper', 'Sigma Scalper 🗿', accountId);

    this.finalizeUpdate(currentState, state, accountId);
  }

  /**
   * Called when a financial quiz is completed
   */
  public recordQuiz(scorePct: number, accountId?: string): void {
    if (scorePct < 80) return;

    const currentState = loadAuraState(accountId);
    let state = currentState;

    const { updatedState: afterQuest, earnedAura } = completeQuest(state, 'quest-quiz', accountId);
    if (earnedAura > 0) {
      state = afterQuest;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-quiz',
        questTitle: 'Ace a Financial Quiz',
        earnedAura,
      });
      soundFx.playSuccessChord();
      triggerConfetti({ particleCount: 80 });
    }

    const { updatedState: afterWeekly, earnedAura: weeklyAura } = completeQuest(
      state,
      'quest-weekly-scholar',
      accountId
    );
    if (weeklyAura > 0) {
      state = afterWeekly;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-weekly-scholar',
        questTitle: 'Weekly Mastery Challenge',
        earnedAura: weeklyAura,
      });
    }

    if (scorePct >= 100) {
      state = this.tryUnlockBadge(state, 'badge-zero-leak', 'Market Mastery Oracle 🔮', accountId);
    }

    this.finalizeUpdate(currentState, state, accountId);
  }

  /**
   * Called when historical simulation advances.
   * Tracks multi-session holding to unlock Diamond Hands after 3+ sessions holding positions.
   */
  public recordSimulationAdvance(accountId?: string, hasPositions?: boolean): void {
    const currentState = loadAuraState(accountId);
    let state = currentState;

    const { updatedState: afterQuest, earnedAura } = completeQuest(state, 'quest-sim', accountId);
    if (earnedAura > 0) {
      state = afterQuest;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-sim',
        questTitle: 'Advance Historical Session',
        earnedAura,
      });
      soundFx.playCoinPing();
    }

    const holdingPosition = hasPositions !== undefined ? hasPositions : this.hasStoredSimulationPositions(accountId);
    if (holdingPosition) {
      const nextSessionsHeld = (state.simulationSessionsHeld ?? 0) + 1;
      state = {
        ...state,
        simulationSessionsHeld: nextSessionsHeld,
      };
      if (nextSessionsHeld >= 3) {
        state = this.tryUnlockBadge(state, 'badge-diamond-hands', 'Diamond Hands 💎', accountId);
      }
    }

    this.finalizeUpdate(currentState, state, accountId);
  }

  /**
   * Called when compound calculator is used
   */
  public recordCalculatorUsed(accountId?: string): void {
    const currentState = loadAuraState(accountId);
    let state = currentState;

    const { updatedState: afterQuest, earnedAura } = completeQuest(state, 'quest-calc', accountId);
    if (earnedAura > 0) {
      state = afterQuest;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-calc',
        questTitle: 'Model Compound APY Math',
        earnedAura,
      });
    }

    state = this.tryUnlockBadge(state, 'badge-compound-king', 'Compound King 🧋', accountId);

    if (state.points !== currentState.points) {
      soundFx.playCoinPing();
      triggerConfetti({ particleCount: 50 });
      this.finalizeUpdate(currentState, state, accountId);
    }
  }

  /**
   * Called when AI Financial Tutor is consulted
   */
  public recordTutorUsed(accountId?: string): void {
    const currentState = loadAuraState(accountId);
    let state = currentState;

    const { updatedState: afterQuest, earnedAura } = completeQuest(state, 'quest-tutor', accountId);
    if (earnedAura > 0) {
      state = afterQuest;
      this.dispatchEvent<QuestEventDetail>(QUEST_COMPLETED_EVENT, {
        questId: 'quest-tutor',
        questTitle: 'Consult AI Financial Tutor',
        earnedAura,
      });
      soundFx.playCoinPing();
    }

    this.finalizeUpdate(currentState, state, accountId);
  }
}

export const questTracker = new QuestTrackerService();

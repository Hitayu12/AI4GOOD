import { AuraBadge, AuraQuest, AuraState, AuraTier } from './auraTypes';
import { learnerStorageKey } from '../practiceStorage';

const STORAGE_KEY = 'ai4good_aura_state_v1';

export const INITIAL_QUESTS: AuraQuest[] = [
  {
    id: 'quest-trade',
    title: 'Paper Trade Spot Order',
    category: 'trading',
    rewardAura: 200,
    completed: false,
    targetTab: 'trading',
    description: 'Execute a whole-share trade with live Yahoo or 2024 pricing.',
    icon: '⚡',
    cadence: 'daily',
    daily: true,
    lastCompletedDate: null,
  },
  {
    id: 'quest-quiz',
    title: 'Ace a Financial Quiz',
    category: 'learning',
    rewardAura: 350,
    completed: false,
    targetTab: 'learning',
    description: 'Score 80%+ on CDs, HYSAs, Stocks or Global Strategy Labs.',
    icon: '📚',
    cadence: 'daily',
    daily: true,
    lastCompletedDate: null,
  },
  {
    id: 'quest-sim',
    title: 'Advance Historical Session',
    category: 'simulation',
    rewardAura: 150,
    completed: false,
    targetTab: 'simulation',
    description: 'Step forward one session without future price leakage.',
    icon: '⏳',
    cadence: 'daily',
    daily: true,
    lastCompletedDate: null,
  },
  {
    id: 'quest-calc',
    title: 'Model Compound APY Math',
    category: 'calculator',
    rewardAura: 100,
    completed: false,
    targetTab: 'calculator',
    description: 'Compare high-yield APY vs. standard 0.01% checking accounts.',
    icon: '🧮',
    cadence: 'daily',
    daily: true,
    lastCompletedDate: null,
  },
  {
    id: 'quest-tutor',
    title: 'Consult AI Financial Tutor',
    category: 'tutor',
    rewardAura: 100,
    completed: false,
    targetTab: 'tutor',
    description: 'Ask AI Tutor about ETF diversification or Boba spending habits.',
    icon: '🤖',
    cadence: 'daily',
    daily: true,
    lastCompletedDate: null,
  },
  {
    id: 'quest-weekly-scholar',
    title: 'Weekly Mastery Challenge',
    category: 'learning',
    rewardAura: 500,
    completed: false,
    targetTab: 'learning',
    description: 'Pass any financial literacy quiz with 80%+ this week.',
    icon: '🏆',
    cadence: 'weekly',
    daily: false,
    lastCompletedDate: null,
  },
];

export const INITIAL_BADGES: AuraBadge[] = [
  {
    id: 'badge-sigma-scalper',
    title: 'Sigma Scalper',
    tagline: 'W Trades Only',
    auraBonus: 500,
    unlocked: false,
    icon: '🗿',
    criteria: 'Executed first paper trade without losing real capital.',
  },
  {
    id: 'badge-diamond-hands',
    title: 'Diamond Hands',
    tagline: 'Held Through Volatility',
    auraBonus: 750,
    unlocked: false,
    icon: '💎',
    criteria: 'Hold stocks across 3+ Market Replay days.',
  },
  {
    id: 'badge-compound-king',
    title: 'Compound King',
    tagline: 'Boba Math Unlocked',
    auraBonus: 600,
    unlocked: false,
    icon: '🧋',
    criteria: 'Turned $25/mo coffee habit into a $15k compounding projection.',
  },
  {
    id: 'badge-zero-leak',
    title: 'Market Mastery Oracle',
    tagline: '100% Quiz Perfection',
    auraBonus: 1000,
    unlocked: false,
    icon: '🔮',
    criteria: 'Scored 100% on a financial literacy quiz.',
  },
  {
    id: 'badge-lucky-bull',
    title: 'Lucky Bull',
    tagline: 'Mystery Crate Winner',
    auraBonus: 0,
    unlocked: false,
    icon: '🍀',
    criteria: 'Pulled an Epic or Legendary drop from the Daily Mystery Crate.',
  },
  {
    id: 'badge-infinite-rizz',
    title: 'Infinite Aura Mogul',
    tagline: 'Top 0.1% Financial IQ',
    auraBonus: 2500,
    unlocked: false,
    icon: '👑',
    criteria: 'Reached 10,000+ Lifetime Aura points.',
  },
];

/** Compute streak-based Aura multiplier: 1.0x base, 1.25x at 3 days, 1.5x at 7 days, 2.0x at 14 days. */
export function computeStreakMultiplier(streakDays: number): number {
  if (streakDays >= 14) return 2.0;
  if (streakDays >= 7) return 1.5;
  if (streakDays >= 3) return 1.25;
  return 1.0;
}

/** Returns today's local date as an ISO date string (YYYY-MM-DD). */
function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns an ISO Monday-based week identifier (YYYY-Www) for a YYYY-MM-DD date string. */
function getWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function mergeQuests(savedQuests: unknown): AuraQuest[] {
  const list = Array.isArray(savedQuests) ? savedQuests : [];
  const byId = new Map<string, Partial<AuraQuest>>();
  for (const item of list) {
    if (item && typeof item === 'object' && typeof (item as AuraQuest).id === 'string') {
      byId.set((item as AuraQuest).id, item as Partial<AuraQuest>);
    }
  }
  return INITIAL_QUESTS.map((template) => {
    const saved = byId.get(template.id);
    if (!saved) return { ...template };
    return {
      ...template,
      completed: Boolean(saved.completed),
      lastCompletedDate: typeof saved.lastCompletedDate === 'string' ? saved.lastCompletedDate : null,
    };
  });
}

function mergeBadges(savedBadges: unknown): AuraBadge[] {
  const list = Array.isArray(savedBadges) ? savedBadges : [];
  const byId = new Map<string, Partial<AuraBadge>>();
  for (const item of list) {
    if (item && typeof item === 'object' && typeof (item as AuraBadge).id === 'string') {
      byId.set((item as AuraBadge).id, item as Partial<AuraBadge>);
    }
  }
  return INITIAL_BADGES.map((template) => {
    const saved = byId.get(template.id);
    return saved ? { ...template, unlocked: Boolean(saved.unlocked) } : { ...template };
  });
}

/**
 * Refresh daily and weekly quests:
 * - Daily quests reset `completed` when `lastCompletedDate !== todayISO()`.
 * - Weekly quests reset `completed` when `lastCompletedDate` is from a prior ISO week.
 */
export function refreshDailyQuests(quests: AuraQuest[], today: string = todayISO()): AuraQuest[] {
  const currentWeek = getWeekKey(today);
  return quests.map((q) => {
    if (!q.completed) return q;
    const isWeekly = q.cadence === 'weekly';
    const isDaily = q.cadence === 'daily' || q.daily === true;
    if (isWeekly) {
      if (!q.lastCompletedDate || getWeekKey(q.lastCompletedDate) !== currentWeek) {
        return { ...q, completed: false };
      }
    } else if (isDaily) {
      if (q.lastCompletedDate !== today) {
        return { ...q, completed: false };
      }
    }
    return q;
  });
}

/**
 * Auto-unlock `badge-infinite-rizz` (Infinite Aura Mogul) once total Aura reaches >= 10,000.
 */
export function applyInfiniteRizzCheck(state: AuraState): AuraState {
  if (state.points < 10000) return state;
  const badge = state.badges.find((b) => b.id === 'badge-infinite-rizz');
  if (!badge || badge.unlocked) return state;

  const newPoints = state.points + badge.auraBonus;
  const tierInfo = computeTier(newPoints);
  return {
    ...state,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
    badges: state.badges.map((b) => (b.id === 'badge-infinite-rizz' ? { ...b, unlocked: true } : b)),
  };
}

export function computeTier(points: number): { tier: AuraTier; level: number; nextTierPoints: number } {
  if (points < 1000) {
    return { tier: 'NPC Saver 💤', level: 1, nextTierPoints: 1000 };
  } else if (points < 2500) {
    return { tier: 'Cash Flow Apprentice 🌱', level: 2, nextTierPoints: 2500 };
  } else if (points < 5000) {
    return { tier: 'Market Rizzler ✨', level: 3, nextTierPoints: 5000 };
  } else if (points < 10000) {
    return { tier: 'Sigma Investor 🗿', level: 4, nextTierPoints: 10000 };
  } else {
    const prestigeOffset = Math.floor((points - 10000) / 15000);
    const level = 5 + prestigeOffset;
    const nextTierPoints = 10000 + (prestigeOffset + 1) * 15000;
    return { tier: 'Infinite Aura Gigachad 👑', level, nextTierPoints };
  }
}

export function loadAuraState(accountId?: string): AuraState {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(learnerStorageKey(STORAGE_KEY, accountId)) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      const points = Number.isSafeInteger(parsed.points) && parsed.points >= 0 ? parsed.points : 0;
      const tierInfo = computeTier(points);
      const streakDays: number = typeof parsed.streakDays === 'number' && parsed.streakDays >= 0 ? parsed.streakDays : 0;
      const mergedQuests = mergeQuests(parsed.quests);
      const quests = refreshDailyQuests(mergedQuests);
      const streakMult = computeStreakMultiplier(streakDays);
      const storedMult = typeof parsed.multiplier === 'number' && parsed.multiplier >= 1 ? parsed.multiplier : 1;
      return {
        points,
        learningAwards: parsed.learningAwards && typeof parsed.learningAwards === 'object' ? parsed.learningAwards : {},
        streakDays,
        lastClaimDate: parsed.lastClaimDate ?? null,
        lastLuckyDropDate: parsed.lastLuckyDropDate ?? null,
        multiplier: Math.max(streakMult, storedMult),
        tier: tierInfo.tier,
        level: tierInfo.level,
        nextTierPoints: tierInfo.nextTierPoints,
        quests,
        badges: mergeBadges(parsed.badges),
        simulationSessionsHeld: typeof parsed.simulationSessionsHeld === 'number' ? parsed.simulationSessionsHeld : 0,
      };
    }
  } catch {
    // fallback if parse or localStorage fails
  }

  const defaultPoints = 0;
  const tierInfo = computeTier(defaultPoints);
  return {
    points: defaultPoints,
    streakDays: 0,
    lastClaimDate: null,
    lastLuckyDropDate: null,
    multiplier: 1,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
    quests: INITIAL_QUESTS.map((q) => ({ ...q })),
    badges: INITIAL_BADGES.map((b) => ({ ...b })),
    simulationSessionsHeld: 0,
  };
}

export function saveAuraState(state: AuraState, accountId?: string): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(learnerStorageKey(STORAGE_KEY, accountId), JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}

export function addAuraPoints(state: AuraState, amount: number, accountId?: string): AuraState {
  const newPoints = state.points + Math.max(0, Math.round(amount));
  const tierInfo = computeTier(newPoints);
  const updated = applyInfiniteRizzCheck({
    ...state,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
  });
  saveAuraState(updated, accountId);
  return updated;
}

export const MISSION_POINTS = 150;
export const REVIEW_POINTS = 50;

/** Award each learning milestone once, including when restored from old progress. */
export function syncLearningAwards(state: AuraState, awards: Record<string, number>, accountId?: string): AuraState {
  const existing = state.learningAwards ?? {};
  const additions = Object.entries(awards).filter(([key]) => !Object.prototype.hasOwnProperty.call(existing, key));
  if (!additions.length) return state;
  return addAuraPoints(
    { ...state, learningAwards: { ...existing, ...Object.fromEntries(additions) } },
    additions.reduce((sum, [, amount]) => sum + amount, 0),
    accountId,
  );
}

export function completeQuest(state: AuraState, questId: string, accountId?: string): { updatedState: AuraState; earnedAura: number } {
  const quest = state.quests.find((q) => q.id === questId);
  if (!quest || quest.completed) {
    return { updatedState: state, earnedAura: 0 };
  }

  const today = todayISO();
  const earnedAura = Math.round(quest.rewardAura * state.multiplier);
  const newQuests = state.quests.map((q) =>
    q.id === questId ? { ...q, completed: true, lastCompletedDate: today } : q
  );
  const newPoints = state.points + earnedAura;
  const tierInfo = computeTier(newPoints);

  const updated = applyInfiniteRizzCheck({
    ...state,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
    quests: newQuests,
  });
  saveAuraState(updated, accountId);
  return { updatedState: updated, earnedAura };
}

export function unlockBadge(state: AuraState, badgeId: string, accountId?: string): { updatedState: AuraState; earnedBonus: number } {
  const badge = state.badges.find((b) => b.id === badgeId);
  if (!badge || badge.unlocked) {
    return { updatedState: state, earnedBonus: 0 };
  }

  const earnedBonus = badge.auraBonus;
  const newBadges = state.badges.map((b) => (b.id === badgeId ? { ...b, unlocked: true } : b));
  const newPoints = state.points + earnedBonus;
  const tierInfo = computeTier(newPoints);

  const baseUpdated: AuraState = {
    ...state,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
    badges: newBadges,
  };
  const updated = badgeId === 'badge-infinite-rizz' ? baseUpdated : applyInfiniteRizzCheck(baseUpdated);
  saveAuraState(updated, accountId);
  return { updatedState: updated, earnedBonus };
}

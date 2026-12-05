import {
  AuraBadge,
  AuraQuest,
  AuraState,
  AuraTier,
  ChartThemeId,
  ShopItem,
  StreakChestMilestone,
  TuckSkinId,
} from './auraTypes';
import { learnerStorageKey } from '../practiceStorage';

const STORAGE_KEY = 'ai4good_aura_state_v1';
export const AURA_UPDATED_EVENT = 'ai4good:aura-updated';

const VALID_TUCK_SKINS: ReadonlySet<TuckSkinId> = new Set([
  'default',
  'tuck-shades',
  'tuck-hoodie',
  'tuck-crown',
]);

const VALID_CHART_THEMES: ReadonlySet<ChartThemeId> = new Set([
  'default',
  'theme-cyber-neon',
  'theme-emerald-pro',
]);

export const SHOP_ITEMS: ShopItem[] = [
  // Coach Tuck Skins
  {
    id: 'tuck-shades',
    name: 'Wall Street Shades Tuck',
    description: 'Equip Coach Tuck with sleek aviator shades for calm market confidence.',
    cost: 250,
    category: 'tuck-skin',
    icon: '🕶️',
    previewBadge: 'Tuck Skin',
  },
  {
    id: 'tuck-hoodie',
    name: 'Founder Hoodie Tuck',
    description: 'Dress Coach Tuck in a signature tech-founder hoodie for builder focus.',
    cost: 400,
    category: 'tuck-skin',
    icon: '🧥',
    previewBadge: 'Tuck Skin',
  },
  {
    id: 'tuck-crown',
    name: 'Champ Crown Tuck',
    description: 'Crown Coach Tuck as a master of compound interest and steady discipline.',
    cost: 800,
    category: 'tuck-skin',
    icon: '👑',
    previewBadge: 'Prestige Skin',
  },
  // Chart Themes
  {
    id: 'theme-cyber-neon',
    name: 'Cyber Neon Chart',
    description: 'High-contrast cyan and violet neon styling for Market Replay charts.',
    cost: 350,
    category: 'chart-theme',
    icon: '🌌',
    previewBadge: 'Chart Theme',
  },
  {
    id: 'theme-emerald-pro',
    name: 'Wall St Emerald Chart',
    description: 'Crisp institutional emerald and gold terminal styling for Replay charts.',
    cost: 350,
    category: 'chart-theme',
    icon: '💹',
    previewBadge: 'Chart Theme',
  },
  // Repeatable Power-Ups
  {
    id: 'streak-freeze',
    name: 'Streak Shield',
    description: 'Automatically protects your daily streak if you miss 1 day. Stackable!',
    cost: 300,
    category: 'power-up',
    icon: '🛡️',
    previewBadge: 'Consumable',
  },
  {
    id: 'replay-cash-boost',
    name: 'Seed Cash Boost +$2,500',
    description: 'Adds +$2,500 extra starting cash to your next Market Replay run. Stackable!',
    cost: 500,
    category: 'power-up',
    icon: '⚡',
    previewBadge: 'Consumable',
  },
  // Market Replay Eras
  {
    id: 'era-2020-crash',
    name: '2020 COVID Crash & Bounce',
    description: 'Unlock the historic 2020 rapid drawdown and V-shaped recovery in Market Replay.',
    cost: 450,
    category: 'market-era',
    icon: '📉',
    previewBadge: 'Replay Era',
  },
  {
    id: 'era-2021-meme',
    name: '2021 Meme Stock Frenzy',
    description: 'Unlock the volatile 2021 retail momentum & short-squeeze era in Market Replay.',
    cost: 600,
    category: 'market-era',
    icon: '🚀',
    previewBadge: 'Replay Era',
  },
  {
    id: 'era-2022-bear',
    name: '2022 Tech Bear Market',
    description: 'Unlock the 2022 rate-hike bear market era to practice risk management.',
    cost: 750,
    category: 'market-era',
    icon: '🐻',
    previewBadge: 'Replay Era',
  },
];

export const STREAK_CHEST_MILESTONES: StreakChestMilestone[] = [
  { day: 1, label: 'Day 1', rewardAura: 0, bonusTag: 'Streak Start', isChest: false },
  { day: 2, label: 'Day 2', rewardAura: 0, bonusTag: 'Momentum', isChest: false },
  { day: 3, label: 'Mystery Chest', rewardAura: 200, bonusTag: '+200 Aura & 1.25x', isChest: true },
  { day: 4, label: 'Day 4', rewardAura: 0, bonusTag: 'Steady Pace', isChest: false },
  { day: 5, label: 'Shield Chest', rewardAura: 0, bonusTag: 'Free Streak Shield', isChest: true },
  { day: 6, label: 'Day 6', rewardAura: 0, bonusTag: 'Almost There', isChest: false },
  { day: 7, label: 'Mega Chest', rewardAura: 500, bonusTag: '+500 Aura & 1.5x', isChest: true },
];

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

/** Returns local date as an ISO date string (YYYY-MM-DD). */
export function todayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftISODays(dateStr: string, offsetDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(ms)) return dateStr;
  const shifted = new Date(ms + offsetDays * 86400000);
  return shifted.toISOString().slice(0, 10);
}

function daysBetweenISO(earlierDateStr: string, laterDateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(earlierDateStr) || !/^\d{4}-\d{2}-\d{2}$/.test(laterDateStr)) {
    return null;
  }
  const earlierMs = Date.parse(`${earlierDateStr}T00:00:00Z`);
  const laterMs = Date.parse(`${laterDateStr}T00:00:00Z`);
  if (Number.isNaN(earlierMs) || Number.isNaN(laterMs)) return null;
  return Math.round((laterMs - earlierMs) / 86400000);
}

function dispatchStorageSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('storage'));
  }
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry === 'string' && entry.length > 0) {
      seen.add(entry);
    }
  }
  return Array.from(seen);
}

function normalizeNonNegInt(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

function normalizeTuckSkin(raw: unknown): TuckSkinId {
  return typeof raw === 'string' && VALID_TUCK_SKINS.has(raw as TuckSkinId)
    ? (raw as TuckSkinId)
    : 'default';
}

function normalizeChartTheme(raw: unknown): ChartThemeId {
  return typeof raw === 'string' && VALID_CHART_THEMES.has(raw as ChartThemeId)
    ? (raw as ChartThemeId)
    : 'default';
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
      const rawStreakDays: number = typeof parsed.streakDays === 'number' && parsed.streakDays >= 0 ? parsed.streakDays : 0;
      let streakDays = rawStreakDays;
      let lastClaimDate: string | null = typeof parsed.lastClaimDate === 'string' ? parsed.lastClaimDate : null;
      let streakFreezes = normalizeNonNegInt(parsed.streakFreezes);
      let streakShieldUsed = Boolean(parsed.streakShieldUsed);
      let shouldPersistShieldOrReset = false;

      if (streakDays > 0 && lastClaimDate) {
        const today = todayISO();
        const daysBetween = daysBetweenISO(lastClaimDate, today);
        if (daysBetween === 2 && streakFreezes > 0) {
          streakFreezes -= 1;
          lastClaimDate = shiftISODays(today, -1);
          streakShieldUsed = true;
          shouldPersistShieldOrReset = true;
        } else if (daysBetween !== null && daysBetween >= 2) {
          streakDays = 0;
          streakShieldUsed = false;
          shouldPersistShieldOrReset = true;
        }
      }

      const mergedQuests = mergeQuests(parsed.quests);
      const quests = refreshDailyQuests(mergedQuests);
      const streakMult = computeStreakMultiplier(streakDays);
      const storedMult = typeof parsed.multiplier === 'number' && parsed.multiplier >= 1 ? parsed.multiplier : 1;
      const effectiveMult =
        streakDays === 0 && rawStreakDays > 0 && storedMult <= computeStreakMultiplier(rawStreakDays)
          ? 1
          : Math.max(streakMult, storedMult);

      const loaded: AuraState = {
        points,
        learningAwards: parsed.learningAwards && typeof parsed.learningAwards === 'object' ? parsed.learningAwards : {},
        streakDays,
        lastClaimDate,
        lastLuckyDropDate: parsed.lastLuckyDropDate ?? null,
        multiplier: effectiveMult,
        tier: tierInfo.tier,
        level: tierInfo.level,
        nextTierPoints: tierInfo.nextTierPoints,
        quests,
        badges: mergeBadges(parsed.badges),
        simulationSessionsHeld: typeof parsed.simulationSessionsHeld === 'number' ? parsed.simulationSessionsHeld : 0,
        purchasedItems: normalizeStringArray(parsed.purchasedItems),
        equippedTuckSkin: normalizeTuckSkin(parsed.equippedTuckSkin),
        equippedChartTheme: normalizeChartTheme(parsed.equippedChartTheme),
        streakFreezes,
        replayBoosts: normalizeNonNegInt(parsed.replayBoosts),
        unlockedEras: normalizeStringArray(parsed.unlockedEras),
        streakShieldUsed,
      };

      if (shouldPersistShieldOrReset) {
        saveAuraState(loaded, accountId);
      }

      return loaded;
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
    purchasedItems: [],
    equippedTuckSkin: 'default',
    equippedChartTheme: 'default',
    streakFreezes: 0,
    replayBoosts: 0,
    unlockedEras: [],
    streakShieldUsed: false,
  };
}

export function saveAuraState(state: AuraState, accountId?: string): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(learnerStorageKey(STORAGE_KEY, accountId), JSON.stringify(state));
      window.dispatchEvent(new Event(AURA_UPDATED_EVENT));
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

/** Upgrade a learning award key to `targetAmount` if higher than the previously recorded award, crediting only the delta. */
export function upgradeLearningAward(
  state: AuraState,
  key: string,
  targetAmount: number,
  accountId?: string,
): AuraState {
  if (!Number.isFinite(targetAmount)) return state;
  const normalizedTarget = Math.max(0, Math.round(targetAmount));
  const existing = state.learningAwards ?? {};
  const rawExisting = existing[key];
  const existingAmount =
    typeof rawExisting === 'number' && Number.isFinite(rawExisting) && rawExisting > 0
      ? rawExisting
      : 0;
  if (normalizedTarget <= existingAmount) return state;

  const delta = normalizedTarget - existingAmount;
  return addAuraPoints(
    { ...state, learningAwards: { ...existing, [key]: normalizedTarget } },
    delta,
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

export interface DailyCheckInResult {
  updatedState: AuraState;
  claimed: boolean;
  earnedAura: number;
  chestBonusAura: number;
  grantedShield: boolean;
  milestone?: StreakChestMilestone;
  shieldUsed: boolean;
}

export function claimDailyCheckIn(
  state: AuraState,
  accountId?: string,
  todayStr: string = todayISO(),
): DailyCheckInResult {
  if (state.lastClaimDate === todayStr) {
    return {
      updatedState: state,
      claimed: false,
      earnedAura: 0,
      chestBonusAura: 0,
      grantedShield: false,
      shieldUsed: false,
    };
  }

  let effectiveStreak = state.streakDays;
  let effectiveFreezes = normalizeNonNegInt(state.streakFreezes);
  let effectiveMultiplier = state.multiplier;
  let shieldUsed = false;

  if (effectiveStreak > 0 && state.lastClaimDate) {
    const daysBetween = daysBetweenISO(state.lastClaimDate, todayStr);
    if (daysBetween === 2) {
      if (effectiveFreezes > 0) {
        effectiveFreezes -= 1;
        shieldUsed = true;
      } else {
        if (effectiveMultiplier <= computeStreakMultiplier(effectiveStreak)) {
          effectiveMultiplier = 1;
        }
        effectiveStreak = 0;
      }
    } else if (daysBetween !== null && daysBetween > 2) {
      if (effectiveMultiplier <= computeStreakMultiplier(effectiveStreak)) {
        effectiveMultiplier = 1;
      }
      effectiveStreak = 0;
    }
  }

  const newStreak = effectiveStreak + 1;
  const newMultiplier = Math.max(effectiveMultiplier, computeStreakMultiplier(newStreak));
  const baseBonus = Math.round(250 * effectiveMultiplier);
  const cycleDay = ((newStreak - 1) % 7) + 1;
  const milestone = STREAK_CHEST_MILESTONES.find((m) => m.day === cycleDay);
  const chestBonusAura = milestone?.isChest ? milestone.rewardAura : 0;
  const grantedShield = cycleDay === 5;
  const earnedAura = baseBonus + chestBonusAura;

  const newPoints = state.points + earnedAura;
  const tierInfo = computeTier(newPoints);

  const updatedState = applyInfiniteRizzCheck({
    ...state,
    points: newPoints,
    streakDays: newStreak,
    multiplier: newMultiplier,
    lastClaimDate: todayStr,
    streakFreezes: effectiveFreezes + (grantedShield ? 1 : 0),
    streakShieldUsed: false,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
  });

  saveAuraState(updatedState, accountId);
  dispatchStorageSync();

  return {
    updatedState,
    claimed: true,
    earnedAura,
    chestBonusAura,
    grantedShield,
    milestone,
    shieldUsed,
  };
}

export interface ShopPurchaseResult {
  updatedState: AuraState;
  purchased: boolean;
  item?: ShopItem;
  error?: string;
}

export function purchaseShopItem(
  state: AuraState,
  itemId: string,
  accountId?: string,
): ShopPurchaseResult {
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) {
    return { updatedState: state, purchased: false, error: 'Shop item not found.' };
  }

  const purchasedItems = normalizeStringArray(state.purchasedItems);
  const unlockedEras = normalizeStringArray(state.unlockedEras);

  if (item.category !== 'power-up') {
    const alreadyOwned =
      purchasedItems.includes(item.id) ||
      (item.category === 'market-era' && unlockedEras.includes(item.id));
    if (alreadyOwned) {
      return { updatedState: state, purchased: false, item, error: 'Item already owned.' };
    }
  }

  if (state.points < item.cost) {
    return { updatedState: state, purchased: false, item, error: 'Not enough Aura points.' };
  }

  const newPoints = Math.max(0, state.points - item.cost);
  const tierInfo = computeTier(newPoints);

  let nextState: AuraState = {
    ...state,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
  };

  if (item.id === 'streak-freeze') {
    nextState = {
      ...nextState,
      streakFreezes: normalizeNonNegInt(state.streakFreezes) + 1,
    };
  } else if (item.id === 'replay-cash-boost') {
    nextState = {
      ...nextState,
      replayBoosts: normalizeNonNegInt(state.replayBoosts) + 1,
    };
  } else {
    const updatedPurchased = Array.from(new Set([...purchasedItems, item.id]));
    nextState = {
      ...nextState,
      purchasedItems: updatedPurchased,
    };
    if (item.category === 'tuck-skin') {
      nextState.equippedTuckSkin = item.id as TuckSkinId;
    } else if (item.category === 'chart-theme') {
      nextState.equippedChartTheme = item.id as ChartThemeId;
    } else if (item.category === 'market-era') {
      nextState.unlockedEras = Array.from(new Set([...unlockedEras, item.id]));
    }
  }

  saveAuraState(nextState, accountId);
  dispatchStorageSync();

  return { updatedState: nextState, purchased: true, item };
}

export interface EquipCosmeticResult {
  updatedState: AuraState;
  equipped: boolean;
  error?: string;
}

export function equipShopCosmetic(
  state: AuraState,
  itemId: string,
  accountId?: string,
  category?: 'tuck-skin' | 'chart-theme',
): EquipCosmeticResult {
  if (itemId === 'default' || itemId === 'default-tuck' || itemId === 'tuck-default' || itemId === 'default-chart' || itemId === 'default-theme' || itemId === 'theme-default') {
    const resetTuck =
      itemId === 'default-tuck' ||
      itemId === 'tuck-default' ||
      (itemId === 'default' && (!category || category === 'tuck-skin'));
    const resetChart =
      itemId === 'default-chart' ||
      itemId === 'default-theme' ||
      itemId === 'theme-default' ||
      (itemId === 'default' && (!category || category === 'chart-theme'));

    const updatedState: AuraState = {
      ...state,
      ...(resetTuck ? { equippedTuckSkin: 'default' as TuckSkinId } : {}),
      ...(resetChart ? { equippedChartTheme: 'default' as ChartThemeId } : {}),
    };
    saveAuraState(updatedState, accountId);
    dispatchStorageSync();
    return { updatedState, equipped: true };
  }

  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item || (item.category !== 'tuck-skin' && item.category !== 'chart-theme')) {
    return { updatedState: state, equipped: false, error: 'Item is not an equippable cosmetic.' };
  }

  const purchasedItems = normalizeStringArray(state.purchasedItems);
  if (!purchasedItems.includes(item.id)) {
    return { updatedState: state, equipped: false, error: 'Item must be purchased before equipping.' };
  }

  const updatedState: AuraState =
    item.category === 'tuck-skin'
      ? { ...state, equippedTuckSkin: item.id as TuckSkinId }
      : { ...state, equippedChartTheme: item.id as ChartThemeId };

  saveAuraState(updatedState, accountId);
  dispatchStorageSync();
  return { updatedState, equipped: true };
}

export interface ConsumeReplayBoostResult {
  consumed: boolean;
  remainingBoosts: number;
  updatedState: AuraState;
}

export function consumeReplayBoost(accountId?: string): ConsumeReplayBoostResult {
  const fresh = loadAuraState(accountId);
  const current = normalizeNonNegInt(fresh.replayBoosts);
  if (current <= 0) {
    return { consumed: false, remainingBoosts: 0, updatedState: fresh };
  }

  const remainingBoosts = current - 1;
  const updatedState: AuraState = {
    ...fresh,
    replayBoosts: remainingBoosts,
  };

  saveAuraState(updatedState, accountId);
  dispatchStorageSync();
  return { consumed: true, remainingBoosts, updatedState };
}

export interface AuraWagerResult {
  updatedState: AuraState;
  delta: number;
}

export function applyAuraWager(
  wagerAmount: number,
  won: boolean,
  accountId?: string,
): AuraWagerResult {
  const fresh = loadAuraState(accountId);
  const safeWager = Number.isFinite(wagerAmount) ? Math.max(0, Math.round(wagerAmount)) : 0;
  if (safeWager === 0) {
    return { updatedState: fresh, delta: 0 };
  }

  const delta = won ? safeWager : -Math.min(fresh.points, safeWager);
  const newPoints = Math.max(0, fresh.points + delta);
  const tierInfo = computeTier(newPoints);

  const updatedState = applyInfiniteRizzCheck({
    ...fresh,
    points: newPoints,
    tier: tierInfo.tier,
    level: tierInfo.level,
    nextTierPoints: tierInfo.nextTierPoints,
  });

  saveAuraState(updatedState, accountId);
  dispatchStorageSync();
  return { updatedState, delta };
}

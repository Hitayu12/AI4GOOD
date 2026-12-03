export type AuraTier =
  | 'NPC Saver 💤'
  | 'Cash Flow Apprentice 🌱'
  | 'Market Rizzler ✨'
  | 'Sigma Investor 🗿'
  | 'Infinite Aura Gigachad 👑';

export interface AuraQuest {
  id: string;
  title: string;
  category: 'trading' | 'learning' | 'simulation' | 'calculator' | 'tutor';
  rewardAura: number;
  completed: boolean;
  targetTab: 'home' | 'portfolio' | 'trading' | 'simulation' | 'learning' | 'calculator' | 'tutor' | 'status';
  description: string;
  icon: string;
  /** Refresh cadence: 'daily' resets every calendar day, 'weekly' resets every week. */
  cadence?: 'daily' | 'weekly';
  /** If true, this quest resets daily. If false/undefined, it's a one-time quest (unless cadence === 'weekly'). */
  daily?: boolean;
  /** ISO date string (YYYY-MM-DD) of when this quest was last completed (for refresh logic). */
  lastCompletedDate?: string | null;
}

export interface AuraBadge {
  id: string;
  title: string;
  tagline: string;
  auraBonus: number;
  unlocked: boolean;
  icon: string;
  criteria: string;
}

export type TuckSkinId = 'default' | 'tuck-shades' | 'tuck-hoodie' | 'tuck-crown';

export type ChartThemeId = 'default' | 'theme-cyber-neon' | 'theme-emerald-pro';

export type ShopItemCategory = 'tuck-skin' | 'chart-theme' | 'power-up' | 'market-era';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  category: ShopItemCategory;
  icon: string;
  previewBadge?: string;
}

export interface StreakChestMilestone {
  day: number;
  label: string;
  rewardAura: number;
  bonusTag?: string;
  isChest?: boolean;
}

export interface AuraState {
  points: number;
  learningAwards?: Record<string, number>;
  streakDays: number;
  lastClaimDate: string | null;
  lastLuckyDropDate?: string | null;
  multiplier: number;
  tier: AuraTier;
  level: number;
  nextTierPoints: number;
  quests: AuraQuest[];
  badges: AuraBadge[];
  /** Number of simulation sessions in which user has advanced while holding stock (for Diamond Hands badge) */
  simulationSessionsHeld?: number;
  /** IDs of non-consumable shop items bought */
  purchasedItems?: string[];
  /** Currently equipped Coach Tuck skin */
  equippedTuckSkin?: TuckSkinId;
  /** Currently equipped chart theme */
  equippedChartTheme?: ChartThemeId;
  /** Consumable Streak Shields remaining */
  streakFreezes?: number;
  /** Consumable Market Replay +$2,500 Starting Cash boosts remaining */
  replayBoosts?: number;
  /** Unlocked Market Replay historical eras */
  unlockedEras?: string[];
  /** True when a Streak Shield was automatically consumed to protect the current streak */
  streakShieldUsed?: boolean;
}

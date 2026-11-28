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
}

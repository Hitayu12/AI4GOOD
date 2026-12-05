import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  AURA_UPDATED_EVENT,
  loadAuraState,
  saveAuraState,
  addAuraPoints,
  computeTier,
  computeStreakMultiplier,
  refreshDailyQuests,
  syncLearningAwards,
  upgradeLearningAward,
  todayISO,
  completeQuest,
  unlockBadge,
  claimDailyCheckIn,
  purchaseShopItem,
  equipShopCosmetic,
  consumeReplayBoost,
  applyAuraWager,
  SHOP_ITEMS,
  STREAK_CHEST_MILESTONES,
  MISSION_POINTS,
  REVIEW_POINTS,
  INITIAL_QUESTS,
  INITIAL_BADGES,
} from './auraService';
import { AuraState } from './auraTypes';

describe('auraService - Learning & Gamification Aura Engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('computeTier', () => {
    it('returns Level 1 NPC Saver for < 1000 points', () => {
      const tier0 = computeTier(0);
      expect(tier0.level).toBe(1);
      expect(tier0.tier).toBe('NPC Saver 💤');
      expect(tier0.nextTierPoints).toBe(1000);

      const tier999 = computeTier(999);
      expect(tier999.level).toBe(1);
      expect(tier999.tier).toBe('NPC Saver 💤');
    });

    it('returns Level 2 Cash Flow Apprentice for 1000..2499 points', () => {
      const tier1000 = computeTier(1000);
      expect(tier1000.level).toBe(2);
      expect(tier1000.tier).toBe('Cash Flow Apprentice 🌱');
      expect(tier1000.nextTierPoints).toBe(2500);

      const tier2499 = computeTier(2499);
      expect(tier2499.level).toBe(2);
    });

    it('returns Level 3 Market Rizzler for 2500..4999 points', () => {
      const tier2500 = computeTier(2500);
      expect(tier2500.level).toBe(3);
      expect(tier2500.tier).toBe('Market Rizzler ✨');
      expect(tier2500.nextTierPoints).toBe(5000);
    });

    it('returns Level 4 Sigma Investor for 5000..9999 points', () => {
      const tier5000 = computeTier(5000);
      expect(tier5000.level).toBe(4);
      expect(tier5000.tier).toBe('Sigma Investor 🗿');
      expect(tier5000.nextTierPoints).toBe(10000);
    });

    it('returns Level 5 Infinite Aura Gigachad for >= 10000 points and scales Prestige levels above 10000', () => {
      const tier10000 = computeTier(10000);
      expect(tier10000.level).toBe(5);
      expect(tier10000.tier).toBe('Infinite Aura Gigachad 👑');
      expect(tier10000.nextTierPoints).toBe(25000);

      const tier25000 = computeTier(25000);
      expect(tier25000.level).toBe(6);
      expect(tier25000.nextTierPoints).toBe(40000);

      const tier40000 = computeTier(40000);
      expect(tier40000.level).toBe(7);
      expect(tier40000.nextTierPoints).toBe(55000);
    });
  });

  describe('syncLearningAwards - Mission Completion & Double-Counting Guard', () => {
    it('grants points properly on initial mission completion', () => {
      const initial = loadAuraState('test-learner');
      expect(initial.points).toBe(0);

      const updated = syncLearningAwards(
        initial,
        { 'mission:cd-basics': MISSION_POINTS },
        'test-learner'
      );

      expect(updated.points).toBe(MISSION_POINTS);
      expect(updated.learningAwards).toEqual({ 'mission:cd-basics': MISSION_POINTS });
    });

    it('prevents double-counting when user clicks complete multiple times', () => {
      const initial = loadAuraState('test-learner');

      // Click 1
      const afterFirstClick = syncLearningAwards(
        initial,
        { 'mission:cd-basics': MISSION_POINTS },
        'test-learner'
      );
      expect(afterFirstClick.points).toBe(MISSION_POINTS);

      // Click 2 (identical award submitted again)
      const afterSecondClick = syncLearningAwards(
        afterFirstClick,
        { 'mission:cd-basics': MISSION_POINTS },
        'test-learner'
      );
      expect(afterSecondClick.points).toBe(MISSION_POINTS);
      expect(afterSecondClick).toBe(afterFirstClick); // Returns unmodified state instance

      // Click 3 (re-submitting multiple times)
      const afterThirdClick = syncLearningAwards(
        afterSecondClick,
        { 'mission:cd-basics': MISSION_POINTS },
        'test-learner'
      );
      expect(afterThirdClick.points).toBe(MISSION_POINTS);
    });

    it('awards new missions incrementally while skipping previously awarded missions', () => {
      const initial = loadAuraState('test-learner');

      // Mission 1 completed
      const state1 = syncLearningAwards(
        initial,
        { 'mission:cd-basics': MISSION_POINTS },
        'test-learner'
      );
      expect(state1.points).toBe(150);

      // Review for mission 1 + Mission 2 completed
      const state2 = syncLearningAwards(
        state1,
        {
          'mission:cd-basics': MISSION_POINTS, // already awarded -> ignored
          'review:cd-basics': REVIEW_POINTS,   // new -> +50
          'mission:hysa-basics': MISSION_POINTS, // new -> +150
        },
        'test-learner'
      );

      expect(state2.points).toBe(150 + 50 + 150); // 350
      expect(Object.keys(state2.learningAwards ?? {})).toHaveLength(3);
    });
  });

  describe('upgradeLearningAward', () => {
    it('credits full targetAmount on first award and only positive delta on upgrade', () => {
      const initial = loadAuraState('upgrade-user');

      const first = upgradeLearningAward(initial, 'quiz:cd-basics', 50, 'upgrade-user');
      expect(first.points).toBe(50);
      expect(first.learningAwards?.['quiz:cd-basics']).toBe(50);

      // Same or lower targetAmount returns unmodified state without extra points
      const same = upgradeLearningAward(first, 'quiz:cd-basics', 50, 'upgrade-user');
      expect(same).toBe(first);
      expect(same.points).toBe(50);

      const lower = upgradeLearningAward(first, 'quiz:cd-basics', 25, 'upgrade-user');
      expect(lower).toBe(first);
      expect(lower.points).toBe(50);

      // Higher targetAmount credits only the positive delta (120 - 50 = 70)
      const upgraded = upgradeLearningAward(first, 'quiz:cd-basics', 120, 'upgrade-user');
      expect(upgraded.points).toBe(120);
      expect(upgraded.learningAwards?.['quiz:cd-basics']).toBe(120);
      expect(loadAuraState('upgrade-user').points).toBe(120);
    });

    it('recomputes tier/level, triggers Infinite Aura Mogul check, and dispatches AURA_UPDATED_EVENT', () => {
      const auraEventSpy = vi.fn();
      window.addEventListener(AURA_UPDATED_EVENT, auraEventSpy);

      const seeded = addAuraPoints(loadAuraState('upgrade-mogul'), 9900, 'upgrade-mogul');
      auraEventSpy.mockClear();

      const upgraded = upgradeLearningAward(seeded, 'quiz:mastery', 200, 'upgrade-mogul');
      expect(upgraded.badges.find((b) => b.id === 'badge-infinite-rizz')?.unlocked).toBe(true);
      expect(upgraded.points).toBe(12600); // 9900 + 200 + 2500 bonus
      expect(upgraded.level).toBe(5);
      expect(upgraded.tier).toBe('Infinite Aura Gigachad 👑');
      expect(auraEventSpy).toHaveBeenCalledTimes(1);

      window.removeEventListener(AURA_UPDATED_EVENT, auraEventSpy);
    });
  });

  describe('todayISO & AURA_UPDATED_EVENT', () => {
    it('formats local calendar date as YYYY-MM-DD', () => {
      const localLateNight = new Date(2026, 11, 3, 23, 55, 0);
      expect(todayISO(localLateNight)).toBe('2026-12-03');
    });

    it('dispatches AURA_UPDATED_EVENT when saveAuraState writes to storage', () => {
      const spy = vi.fn();
      window.addEventListener(AURA_UPDATED_EVENT, spy);

      const state = loadAuraState('event-user');
      saveAuraState({ ...state, points: 42 }, 'event-user');
      expect(spy).toHaveBeenCalledTimes(1);

      window.removeEventListener(AURA_UPDATED_EVENT, spy);
    });
  });

  describe('addAuraPoints', () => {
    it('safely increments points and recalibrates tier and level', () => {
      const state = loadAuraState();
      const next = addAuraPoints(state, 1200);

      expect(next.points).toBe(1200);
      expect(next.level).toBe(2);
      expect(next.tier).toBe('Cash Flow Apprentice 🌱');
    });

    it('clamps negative amounts to zero', () => {
      const state = loadAuraState();
      const next = addAuraPoints(state, -500);

      expect(next.points).toBe(0);
    });

    it('rounds fractional point amounts', () => {
      const state = loadAuraState();
      const next = addAuraPoints(state, 150.7);

      expect(next.points).toBe(151);
    });
  });

  describe('completeQuest', () => {
    it('completes quest and applies multiplier bonus', () => {
      const state: AuraState = {
        ...loadAuraState(),
        multiplier: 2.0,
      };

      const result = completeQuest(state, 'quest-trade');
      expect(result.earnedAura).toBe(Math.round(200 * 2.0)); // 400
      expect(result.updatedState.points).toBe(400);

      const quest = result.updatedState.quests.find((q) => q.id === 'quest-trade');
      expect(quest?.completed).toBe(true);
    });

    it('does not double count on multiple calls for the same quest', () => {
      const state = loadAuraState();
      const first = completeQuest(state, 'quest-trade');
      expect(first.earnedAura).toBe(200);

      const second = completeQuest(first.updatedState, 'quest-trade');
      expect(second.earnedAura).toBe(0);
      expect(second.updatedState.points).toBe(first.updatedState.points);
    });

    it('returns zero for non-existent quest', () => {
      const state = loadAuraState();
      const res = completeQuest(state, 'non-existent-quest');
      expect(res.earnedAura).toBe(0);
      expect(res.updatedState).toBe(state);
    });
  });

  describe('unlockBadge', () => {
    it('unlocks badge and awards bonus', () => {
      const state = loadAuraState();
      const res = unlockBadge(state, 'badge-sigma-scalper');
      expect(res.earnedBonus).toBe(500);
      expect(res.updatedState.points).toBe(500);

      const badge = res.updatedState.badges.find((b) => b.id === 'badge-sigma-scalper');
      expect(badge?.unlocked).toBe(true);
    });

    it('does not award bonus twice if badge is already unlocked', () => {
      const state = loadAuraState();
      const first = unlockBadge(state, 'badge-sigma-scalper');
      expect(first.earnedBonus).toBe(500);

      const second = unlockBadge(first.updatedState, 'badge-sigma-scalper');
      expect(second.earnedBonus).toBe(0);
      expect(second.updatedState.points).toBe(500);
    });
  });

  describe('loadAuraState & saveAuraState', () => {
    it('falls back to default state if localStorage is empty or corrupted', () => {
      localStorage.setItem('ai4good_aura_state_v1', 'invalid json string');
      const state = loadAuraState();
      expect(state.points).toBe(0);
      expect(state.tier).toBe('NPC Saver 💤');
      expect(state.quests).toHaveLength(INITIAL_QUESTS.length);
      expect(state.badges).toHaveLength(INITIAL_BADGES.length);
    });

    it('persists and reloads state correctly per learner accountId', () => {
      const state: AuraState = {
        ...loadAuraState('learner-123'),
        points: 4200,
        streakDays: 5,
      };

      saveAuraState(state, 'learner-123');
      const loaded = loadAuraState('learner-123');

      expect(loaded.points).toBe(4200);
      expect(loaded.streakDays).toBe(5);
      expect(loaded.tier).toBe('Market Rizzler ✨');

      // Different account is isolated
      const otherAccount = loadAuraState('learner-other');
      expect(otherAccount.points).toBe(0);
    });
  });

  describe('computeStreakMultiplier & dynamic streak boost', () => {
    it('computes 1.0x, 1.25x, 1.5x, and 2.0x tiers from login streak', () => {
      expect(computeStreakMultiplier(0)).toBe(1.0);
      expect(computeStreakMultiplier(2)).toBe(1.0);
      expect(computeStreakMultiplier(3)).toBe(1.25);
      expect(computeStreakMultiplier(6)).toBe(1.25);
      expect(computeStreakMultiplier(7)).toBe(1.5);
      expect(computeStreakMultiplier(13)).toBe(1.5);
      expect(computeStreakMultiplier(14)).toBe(2.0);
      expect(computeStreakMultiplier(30)).toBe(2.0);
    });

    it('applies dynamic streak multiplier when loading persisted state', () => {
      const base = loadAuraState('streak-user');
      saveAuraState({ ...base, streakDays: 7, multiplier: 1 }, 'streak-user');
      expect(loadAuraState('streak-user').multiplier).toBe(1.5);

      saveAuraState({ ...base, streakDays: 14, multiplier: 1 }, 'streak-user');
      expect(loadAuraState('streak-user').multiplier).toBe(2.0);
    });
  });

  describe('refreshDailyQuests (Daily & Weekly Refresh)', () => {
    it('resets daily quests on a new day while preserving same-day completions', () => {
      const state = loadAuraState('daily-user');
      const { updatedState } = completeQuest(state, 'quest-trade', 'daily-user');
      const completedToday = updatedState.quests.find((q) => q.id === 'quest-trade');
      expect(completedToday?.completed).toBe(true);
      expect(completedToday?.lastCompletedDate).toBeTruthy();

      // Same day reload stays completed
      expect(loadAuraState('daily-user').quests.find((q) => q.id === 'quest-trade')?.completed).toBe(true);

      // Next day resets daily quest
      const tomorrowRefreshed = refreshDailyQuests(updatedState.quests, '2099-12-31');
      expect(tomorrowRefreshed.find((q) => q.id === 'quest-trade')?.completed).toBe(false);
    });

    it('keeps weekly quests completed within the same week and resets in a new week', () => {
      const weeklyOnly = INITIAL_QUESTS.map((q) =>
        q.id === 'quest-weekly-scholar'
          ? { ...q, completed: true, lastCompletedDate: '2026-11-23' }
          : q
      );

      // Wednesday of the same week (Nov 23 is Monday)
      const sameWeek = refreshDailyQuests(weeklyOnly, '2026-11-25');
      expect(sameWeek.find((q) => q.id === 'quest-weekly-scholar')?.completed).toBe(true);

      // Next Monday
      const nextWeek = refreshDailyQuests(weeklyOnly, '2026-11-30');
      expect(nextWeek.find((q) => q.id === 'quest-weekly-scholar')?.completed).toBe(false);
    });
  });

  describe('Infinite Aura Mogul auto-unlock', () => {
    it('auto-unlocks badge-infinite-rizz when points reach >= 10,000', () => {
      const state = loadAuraState('mogul-user');
      const updated = addAuraPoints(state, 10000, 'mogul-user');
      expect(updated.badges.find((b) => b.id === 'badge-infinite-rizz')?.unlocked).toBe(true);
      expect(updated.points).toBe(12500);
    });
  });

  describe('Aura Shop, Cosmetics, Eras, Power-Ups & Wagers', () => {
    it('loads legacy saved AuraState JSON with safe shop defaults', () => {
      localStorage.setItem(
        'ai4good_aura_state_v1:legacy-user',
        JSON.stringify({
          points: 1200,
          streakDays: 2,
          lastClaimDate: null,
          multiplier: 1,
          quests: [],
          badges: [],
        })
      );

      const loaded = loadAuraState('legacy-user');
      expect(loaded.points).toBe(1200);
      expect(loaded.purchasedItems).toEqual([]);
      expect(loaded.equippedTuckSkin).toBe('default');
      expect(loaded.equippedChartTheme).toBe('default');
      expect(loaded.streakFreezes).toBe(0);
      expect(loaded.replayBoosts).toBe(0);
      expect(loaded.unlockedEras).toEqual([]);
    });

    it('contains all required shop items and 7-day streak chest milestones', () => {
      expect(SHOP_ITEMS.map((i) => i.id)).toEqual(
        expect.arrayContaining([
          'tuck-shades',
          'tuck-hoodie',
          'tuck-crown',
          'theme-cyber-neon',
          'theme-emerald-pro',
          'streak-freeze',
          'replay-cash-boost',
          'era-2020-crash',
          'era-2021-meme',
          'era-2022-bear',
        ])
      );
      expect(STREAK_CHEST_MILESTONES).toHaveLength(7);
      expect(STREAK_CHEST_MILESTONES.find((m) => m.day === 3)?.rewardAura).toBe(200);
      expect(STREAK_CHEST_MILESTONES.find((m) => m.day === 5)?.bonusTag).toMatch(/Streak Shield/i);
      expect(STREAK_CHEST_MILESTONES.find((m) => m.day === 7)?.rewardAura).toBe(500);
    });

    it('purchases Tuck skins, auto-equips, deducts points, recomputes tier, and prevents duplicate purchase', () => {
      const storageSpy = vi.fn();
      window.addEventListener('storage', storageSpy);

      const seeded = addAuraPoints(loadAuraState('shop-user'), 1100, 'shop-user');
      expect(seeded.level).toBe(2);

      const res = purchaseShopItem(seeded, 'tuck-shades', 'shop-user');
      expect(res.purchased).toBe(true);
      expect(res.updatedState.points).toBe(850);
      expect(res.updatedState.level).toBe(1);
      expect(res.updatedState.purchasedItems).toContain('tuck-shades');
      expect(res.updatedState.equippedTuckSkin).toBe('tuck-shades');
      expect(storageSpy).toHaveBeenCalled();

      // Cannot buy same non-repeatable skin twice
      const dup = purchaseShopItem(res.updatedState, 'tuck-shades', 'shop-user');
      expect(dup.purchased).toBe(false);
      expect(dup.updatedState.points).toBe(850);

      // Cannot buy if balance is too low (only 850 points, or 50 after buying tuck-crown)
      const crownBuy = purchaseShopItem(res.updatedState, 'tuck-crown', 'shop-user');
      expect(crownBuy.purchased).toBe(true);
      expect(crownBuy.updatedState.points).toBe(50);

      const tooExpensive = purchaseShopItem(crownBuy.updatedState, 'tuck-hoodie', 'shop-user');
      expect(tooExpensive.purchased).toBe(false);
      expect(tooExpensive.updatedState.points).toBe(50);

      window.removeEventListener('storage', storageSpy);
    });

    it('purchases Chart themes and Market Replay eras and switches cosmetics cleanly', () => {
      const seeded = addAuraPoints(loadAuraState('cosmetic-user'), 2000, 'cosmetic-user');

      const themeBuy = purchaseShopItem(seeded, 'theme-cyber-neon', 'cosmetic-user');
      expect(themeBuy.purchased).toBe(true);
      expect(themeBuy.updatedState.equippedChartTheme).toBe('theme-cyber-neon');

      const eraBuy = purchaseShopItem(themeBuy.updatedState, 'era-2021-meme', 'cosmetic-user');
      expect(eraBuy.purchased).toBe(true);
      expect(eraBuy.updatedState.unlockedEras).toContain('era-2021-meme');
      expect(eraBuy.updatedState.purchasedItems).toContain('era-2021-meme');

      // Cannot equip unowned skin
      const unownedEquip = equipShopCosmetic(eraBuy.updatedState, 'tuck-crown', 'cosmetic-user');
      expect(unownedEquip.equipped).toBe(false);

      // Reset chart theme to default, then re-equip owned theme
      const resetDefault = equipShopCosmetic(eraBuy.updatedState, 'default', 'cosmetic-user', 'chart-theme');
      expect(resetDefault.equipped).toBe(true);
      expect(resetDefault.updatedState.equippedChartTheme).toBe('default');

      const reEquip = equipShopCosmetic(resetDefault.updatedState, 'theme-cyber-neon', 'cosmetic-user');
      expect(reEquip.equipped).toBe(true);
      expect(reEquip.updatedState.equippedChartTheme).toBe('theme-cyber-neon');
    });

    it('supports repeatable power-up purchases and atomic consumeReplayBoost', () => {
      const seeded = addAuraPoints(loadAuraState('power-user'), 2000, 'power-user');
      const b1 = purchaseShopItem(seeded, 'replay-cash-boost', 'power-user');
      const b2 = purchaseShopItem(b1.updatedState, 'replay-cash-boost', 'power-user');
      expect(b2.purchased).toBe(true);
      expect(b2.updatedState.replayBoosts).toBe(2);
      expect(b2.updatedState.points).toBe(1000);

      const c1 = consumeReplayBoost('power-user');
      expect(c1.consumed).toBe(true);
      expect(c1.remainingBoosts).toBe(1);

      const c2 = consumeReplayBoost('power-user');
      expect(c2.consumed).toBe(true);
      expect(c2.remainingBoosts).toBe(0);

      const c3 = consumeReplayBoost('power-user');
      expect(c3.consumed).toBe(false);
      expect(c3.remainingBoosts).toBe(0);
    });

    it('applies Aura wagers (win profit, loss capped at 0, infinite rizz check, storage event)', () => {
      const storageSpy = vi.fn();
      window.addEventListener('storage', storageSpy);

      addAuraPoints(loadAuraState('wager-user'), 9800, 'wager-user');

      // Win crosses 10,000 -> unlocks Infinite Aura Mogul (+2500)
      const winRes = applyAuraWager(300, true, 'wager-user');
      expect(winRes.delta).toBe(300);
      expect(winRes.updatedState.points).toBe(12600);
      expect(winRes.updatedState.badges.find((b) => b.id === 'badge-infinite-rizz')?.unlocked).toBe(true);

      // Loss exceeding current points clamps at 0
      const loseRes = applyAuraWager(20000, false, 'wager-user');
      expect(loseRes.delta).toBe(-12600);
      expect(loseRes.updatedState.points).toBe(0);
      expect(loseRes.updatedState.level).toBe(1);
      expect(storageSpy).toHaveBeenCalled();

      window.removeEventListener('storage', storageSpy);
    });
  });

  describe('Streak Shield Auto-Preservation & 7-Day Milestone Chests', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('auto-consumes 1 Streak Shield in loadAuraState when 1 day was missed (daysBetween === 2)', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));

      const base = loadAuraState('shield-user');
      saveAuraState(
        {
          ...base,
          streakDays: 5,
          lastClaimDate: '2026-12-01', // 2 days before 2026-12-03 (missed Dec 2)
          streakFreezes: 2,
          multiplier: 1.25,
        },
        'shield-user'
      );

      // First load consumes 1 shield and preserves streakDays = 5
      const firstLoad = loadAuraState('shield-user');
      expect(firstLoad.streakDays).toBe(5);
      expect(firstLoad.streakFreezes).toBe(1);
      expect(firstLoad.streakShieldUsed).toBe(true);

      // Reloading again on the same day must NOT consume a second shield
      const secondLoad = loadAuraState('shield-user');
      expect(secondLoad.streakDays).toBe(5);
      expect(secondLoad.streakFreezes).toBe(1);
    });

    it('resets streak when 1 day was missed with 0 shields, or when 2+ days were missed', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));

      const base = loadAuraState('no-shield-user');
      saveAuraState(
        {
          ...base,
          streakDays: 4,
          lastClaimDate: '2026-12-01',
          streakFreezes: 0,
          multiplier: 1.25,
        },
        'no-shield-user'
      );
      const broken = loadAuraState('no-shield-user');
      expect(broken.streakDays).toBe(0);
      expect(broken.multiplier).toBe(1);

      // Missing 2 days (Nov 30 -> Dec 3) cannot be saved by a single shield
      saveAuraState(
        {
          ...base,
          streakDays: 4,
          lastClaimDate: '2026-11-30',
          streakFreezes: 3,
          multiplier: 1.25,
        },
        'two-day-gap-user'
      );
      const twoDayGap = loadAuraState('two-day-gap-user');
      expect(twoDayGap.streakDays).toBe(0);
      expect(twoDayGap.streakFreezes).toBe(3);
    });

    it('awards Day 3 Mystery Chest (+200), Day 5 Free Streak Shield, and Day 7 Mega Chest (+500)', () => {
      const state = loadAuraState('chest-user');

      // Day 1
      const d1 = claimDailyCheckIn(state, 'chest-user', '2026-12-01');
      expect(d1.earnedAura).toBe(250);
      expect(d1.updatedState.streakDays).toBe(1);

      // Day 2
      const d2 = claimDailyCheckIn(d1.updatedState, 'chest-user', '2026-12-02');
      expect(d2.earnedAura).toBe(250);

      // Day 3 -> Mystery Chest (+200 Aura)
      const d3 = claimDailyCheckIn(d2.updatedState, 'chest-user', '2026-12-03');
      expect(d3.chestBonusAura).toBe(200);
      expect(d3.earnedAura).toBe(250 + 200);
      expect(d3.updatedState.multiplier).toBe(1.25);

      // Day 4 -> 250 * 1.25 = 313
      const d4 = claimDailyCheckIn(d3.updatedState, 'chest-user', '2026-12-04');
      expect(d4.earnedAura).toBe(Math.round(250 * 1.25));

      // Day 5 -> Free Streak Shield
      const d5 = claimDailyCheckIn(d4.updatedState, 'chest-user', '2026-12-05');
      expect(d5.grantedShield).toBe(true);
      expect(d5.updatedState.streakFreezes).toBe(1);

      // Day 6
      const d6 = claimDailyCheckIn(d5.updatedState, 'chest-user', '2026-12-06');
      expect(d6.updatedState.streakDays).toBe(6);

      // Day 7 -> Mega Chest (+500 Aura)
      const d7 = claimDailyCheckIn(d6.updatedState, 'chest-user', '2026-12-07');
      expect(d7.chestBonusAura).toBe(500);
      expect(d7.earnedAura).toBe(Math.round(250 * 1.25) + 500);
      expect(d7.updatedState.multiplier).toBe(1.5);
    });
  });
});

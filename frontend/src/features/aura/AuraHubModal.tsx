import { useEffect, useState } from 'react';
import { AuraBadge, AuraQuest, AuraState, ShopItem, ShopItemCategory } from './auraTypes';
import {
  claimDailyCheckIn,
  equipShopCosmetic,
  loadAuraState,
  purchaseShopItem,
  SHOP_ITEMS,
  STREAK_CHEST_MILESTONES,
  todayISO,
} from './auraService';
import { learnerStorageKey } from '../practiceStorage';
import { soundFx } from '../gamification/soundFxService';
import { triggerConfetti } from '../../components/common/CelebrationConfetti';
import { useModalFocus } from '../../components/common/useModalFocus';

export interface AuraHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  auraState: AuraState;
  onUpdateAura: (newState: AuraState) => void;
  onNavigateTab: (
    tab: 'home' | 'portfolio' | 'trading' | 'simulation' | 'learning' | 'calculator' | 'tutor' | 'status'
  ) => void;
  onOpenDailyDrop?: () => void;
  onOpenLeaderboard?: () => void;
  accountId?: string;
  initialTab?: HubTab;
}

type HubTab = 'overview' | 'shop';

const SHOP_GROUPS: Array<{ category: ShopItemCategory; title: string; icon: string; subtitle: string }> = [
  {
    category: 'market-era',
    title: 'Market Eras',
    icon: '⏳',
    subtitle: 'Unlock classic boom, crash, and meme-frenzy Market Replay timelines.',
  },
  {
    category: 'tuck-skin',
    title: 'Coach Tuck Skins',
    icon: '🐶',
    subtitle: 'Customize Coach Tuck’s look across lessons and Market Replay.',
  },
  {
    category: 'chart-theme',
    title: 'Chart Themes',
    icon: '📈',
    subtitle: 'Upgrade your Market Replay price chart palette.',
  },
  {
    category: 'power-up',
    title: 'Power-Ups',
    icon: '⚡',
    subtitle: 'Stackable consumables that protect streaks and boost starting cash.',
  },
];

export function AuraHubModal({
  isOpen,
  onClose,
  auraState,
  onUpdateAura,
  onNavigateTab,
  onOpenDailyDrop,
  onOpenLeaderboard,
  accountId,
  initialTab = 'overview',
}: AuraHubModalProps) {
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [claimCelebration, setClaimCelebration] = useState<string | null>(null);
  const [shopFeedback, setShopFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setShopFeedback(null);
    }
  }, [isOpen, initialTab]);

  const dialogRef = useModalFocus(isOpen, onClose);

  if (!isOpen) return null;

  const todayStr = todayISO();
  const hasClaimedToday = auraState.lastClaimDate === todayStr;

  const getLatestState = (): AuraState => {
    const storageKey = learnerStorageKey('ai4good_aura_state_v1', accountId);
    const hasStored = typeof window !== 'undefined' && localStorage.getItem(storageKey) !== null;
    return hasStored ? loadAuraState(accountId) : auraState;
  };

  const handleClaimDaily = () => {
    const latestState = getLatestState();
    if (hasClaimedToday || latestState.lastClaimDate === todayStr) return;

    const result = claimDailyCheckIn(latestState, accountId, todayStr);
    if (!result.claimed) return;

    onUpdateAura(result.updatedState);

    if (result.milestone?.isChest) {
      soundFx.playLevelUpChime();
      triggerConfetti({ particleCount: 110 });
    } else {
      soundFx.playCoinPing();
      triggerConfetti({ particleCount: 75 });
    }

    const chestDetails: string[] = [];
    if (result.chestBonusAura > 0 && result.milestone) {
      chestDetails.push(`${result.milestone.label} +${result.chestBonusAura} Bonus Aura!`);
    }
    if (result.grantedShield) {
      chestDetails.push('Free Streak Shield 🛡️ unlocked!');
    }

    const extraText = chestDetails.length > 0 ? ` ${chestDetails.join(' ')}` : '';
    setClaimCelebration(
      `+${result.earnedAura} AURA FARMED! 🔥 Streak: ${result.updatedState.streakDays} days (${result.updatedState.multiplier}x boost)!${extraText}`
    );
    setTimeout(() => setClaimCelebration(null), 4000);
  };

  const handleBuyItem = (item: ShopItem) => {
    const latestState = getLatestState();
    const res = purchaseShopItem(latestState, item.id, accountId);
    if (!res.purchased) {
      setShopFeedback({ type: 'error', text: res.error ?? 'Unable to complete purchase.' });
      return;
    }

    onUpdateAura(res.updatedState);
    soundFx.playLevelUpChime();
    triggerConfetti({ particleCount: 70 });

    const equipNote =
      item.category === 'tuck-skin' || item.category === 'chart-theme' ? ' Equipped automatically!' : '';
    setShopFeedback({
      type: 'success',
      text: `Unlocked ${item.name} (-${item.cost.toLocaleString()} Aura)!${equipNote}`,
    });
  };

  const handleEquipCosmetic = (itemId: string, category: 'tuck-skin' | 'chart-theme', label: string) => {
    const latestState = getLatestState();
    const res = equipShopCosmetic(latestState, itemId, accountId, category);
    if (!res.equipped) {
      setShopFeedback({ type: 'error', text: res.error ?? 'Could not equip cosmetic.' });
      return;
    }

    onUpdateAura(res.updatedState);
    soundFx.playTactileClick();
    setShopFeedback({
      type: 'success',
      text: itemId === 'default' ? `Switched ${category === 'tuck-skin' ? 'Coach Tuck' : 'Chart Theme'} back to Default.` : `Equipped ${label}!`,
    });
  };

  const currentLevelFloor =
    auraState.level === 1
      ? 0
      : auraState.level === 2
      ? 1000
      : auraState.level === 3
      ? 2500
      : auraState.level === 4
      ? 5000
      : 10000 + (auraState.level - 5) * 15000;
  const progressPercent = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((auraState.points - currentLevelFloor) /
          (auraState.nextTierPoints - currentLevelFloor)) *
          100
      )
    )
  );

  const streakFreezes = auraState.streakFreezes ?? 0;
  const replayBoosts = auraState.replayBoosts ?? 0;
  const purchasedItems = auraState.purchasedItems ?? [];
  const unlockedEras = auraState.unlockedEras ?? [];
  const equippedTuckSkin = auraState.equippedTuckSkin ?? 'default';
  const equippedChartTheme = auraState.equippedChartTheme ?? 'default';

  const completedCycleDays =
    auraState.streakDays <= 0
      ? 0
      : auraState.streakDays <= 7
      ? auraState.streakDays
      : ((auraState.streakDays - 1) % 7) + 1;
  const streakWeekNumber = auraState.streakDays > 7 ? Math.floor((auraState.streakDays - 1) / 7) + 1 : 1;

  const nextClaimStreak = auraState.streakDays + 1;
  const nextClaimCycleDay = ((nextClaimStreak - 1) % 7) + 1;
  const nextMilestone = STREAK_CHEST_MILESTONES.find((m) => m.day === nextClaimCycleDay);
  const nextDailyBase = Math.round(250 * auraState.multiplier);
  const nextDailyDisplay = nextDailyBase + (nextMilestone?.isChest ? nextMilestone.rewardAura : 0);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Aura Farming Hub"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl bg-slate-900 border border-purple-500/30 shadow-2xl overflow-hidden animate-scaleUp max-h-[90vh] flex flex-col text-slate-100 ring-1 ring-purple-500/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Animated Cyber Holographic Aura Header */}
        <div className="relative overflow-hidden p-6 bg-gradient-to-br from-purple-900 via-indigo-950 to-slate-950 border-b border-purple-800/40 shrink-0">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-purple-500/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-cyan-500/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  ⚡ AURA FARMING HQ
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                  <span>🔥</span>
                  <span>{auraState.streakDays}-Day Streak</span>
                </span>
                <span
                  data-testid="header-streak-shields"
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-400/15 text-cyan-200 border border-cyan-400/30 flex items-center gap-1"
                >
                  <span>🛡️</span>
                  <span>{streakFreezes} Shields</span>
                </span>
                <span
                  data-testid="header-cash-boosts"
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/15 text-emerald-200 border border-emerald-400/30 flex items-center gap-1"
                >
                  <span>⚡</span>
                  <span>{replayBoosts} Cash Boosts</span>
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2 mt-1">
                <span>The Financial Aura Hub</span>
                <span className="text-xl">🗿</span>
              </h2>
              <p className="text-xs text-slate-300">
                Farm aura points through smart trading, crushing quizzes, and spend them on skins, themes &amp; eras.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Aura Hub"
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center font-bold text-sm transition-colors border border-slate-700 shrink-0"
            >
              ✕
            </button>
          </div>

          {auraState.streakShieldUsed && (
            <div className="mt-3 p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-xs font-semibold flex items-center gap-2">
              <span>🛡️</span>
              <span>Streak Shield saved your {auraState.streakDays}-day streak! Claim today to keep it rolling.</span>
            </div>
          )}

          {/* Aura Score & Rank Card Banner */}
          <div className="mt-4 p-4 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 block">
                Total Aura
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-3xl sm:text-4xl font-black text-white font-mono tracking-tight bg-gradient-to-r from-purple-200 via-pink-200 to-amber-200 bg-clip-text text-transparent">
                  +{auraState.points.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-amber-300">AURA</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-black text-emerald-400">
                  {auraState.tier}
                </span>
                <span className="text-[10px] text-slate-400">
                  {auraState.level > 5 ? `(Level ${auraState.level} • Prestige)` : `(Level ${auraState.level} of 5)`}
                </span>
              </div>
            </div>

            {/* Daily Claim Button */}
            <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClaimDaily}
                disabled={hasClaimedToday}
                className={`px-4 py-2.5 rounded-xl font-black text-xs transition-all flex items-center gap-2 shadow-lg ${
                  hasClaimedToday
                    ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                    : 'bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 hover:from-amber-300 hover:to-pink-400 text-slate-950 shadow-amber-500/25 ring-2 ring-amber-300/40 transform hover:-translate-y-0.5 cursor-pointer'
                }`}
              >
                <span>{hasClaimedToday ? '✅' : nextMilestone?.isChest ? '🎁' : '🎁'}</span>
                <span>
                  {hasClaimedToday
                    ? 'Daily Aura Claimed'
                    : `Claim Daily +${nextDailyDisplay} Aura`}
                </span>
              </button>
              <span className="text-[10px] text-slate-400 font-medium">
                {hasClaimedToday
                  ? 'Come back tomorrow for your streak bonus'
                  : nextMilestone?.isChest
                  ? `Includes ${auraState.multiplier}x Boost + Day ${nextMilestone.day} ${nextMilestone.label}!`
                  : `Includes ${auraState.multiplier}x Streak Boost`}
              </span>
            </div>
          </div>

          {claimCelebration && (
            <div className="mt-3 p-2.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-bold text-center animate-fadeIn">
              🎉 {claimCelebration}
            </div>
          )}

          {/* Level Progress Bar */}
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span>Tier Progress to Next Prestige Rank</span>
              <span className="font-mono">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden ring-1 ring-white/10">
              <div
                className="h-full bg-gradient-to-r from-purple-500 via-indigo-400 to-amber-400 rounded-full transition-all duration-500 shadow-sm shadow-purple-500/50"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Hub Navigation Tabs */}
          <div role="tablist" aria-label="Aura Hub Sections" className="mt-4 flex items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'overview'
                  ? 'bg-white text-slate-950 shadow-md'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 border border-slate-700'
              }`}
            >
              <span>🎯</span>
              <span>Quests &amp; Badges</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'shop'}
              onClick={() => setActiveTab('shop')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'shop'
                  ? 'bg-gradient-to-r from-amber-300 to-pink-300 text-slate-950 shadow-md'
                  : 'bg-purple-500/20 text-purple-200 hover:bg-purple-500/30 border border-purple-400/40'
              }`}
            >
              <span>🛍️</span>
              <span>Aura Shop</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-slate-950/20">
                {SHOP_ITEMS.length}
              </span>
            </button>
          </div>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {activeTab === 'shop' ? (
            <div className="space-y-6" data-testid="aura-shop-panel">
              {shopFeedback && (
                <div
                  role="status"
                  className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border ${
                    shopFeedback.type === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  <span>{shopFeedback.type === 'success' ? '🎉' : '⚠️'} {shopFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setShopFeedback(null)}
                    className="text-slate-300 hover:text-white text-xs px-1.5 cursor-pointer"
                    aria-label="Dismiss shop message"
                  >
                    ✕
                  </button>
                </div>
              )}

              {SHOP_GROUPS.map((group) => {
                const items = SHOP_ITEMS.filter((item) => item.category === group.category);
                const showDefaultSkinReset = group.category === 'tuck-skin' && equippedTuckSkin !== 'default';
                const showDefaultThemeReset = group.category === 'chart-theme' && equippedChartTheme !== 'default';

                return (
                  <section key={group.category} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <span>{group.icon}</span>
                          <span>{group.title}</span>
                        </h3>
                        <p className="text-[11px] text-slate-400">{group.subtitle}</p>
                      </div>

                      {showDefaultSkinReset && (
                        <button
                          type="button"
                          onClick={() => handleEquipCosmetic('default', 'tuck-skin', 'Default Tuck')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10px] font-bold cursor-pointer"
                        >
                          Reset Tuck to Default
                        </button>
                      )}
                      {showDefaultThemeReset && (
                        <button
                          type="button"
                          onClick={() => handleEquipCosmetic('default', 'chart-theme', 'Default Chart')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10px] font-bold cursor-pointer"
                        >
                          Reset Chart to Default
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {items.map((item) => {
                        const isPowerUp = item.category === 'power-up';
                        const isEra = item.category === 'market-era';
                        const isCosmetic = item.category === 'tuck-skin' || item.category === 'chart-theme';
                        const isOwned = isPowerUp
                          ? false
                          : purchasedItems.includes(item.id) || (isEra && unlockedEras.includes(item.id));
                        const isEquipped =
                          (item.category === 'tuck-skin' && equippedTuckSkin === item.id) ||
                          (item.category === 'chart-theme' && equippedChartTheme === item.id);
                        const canAfford = auraState.points >= item.cost;
                        const powerUpCount =
                          item.id === 'streak-freeze'
                            ? streakFreezes
                            : item.id === 'replay-cash-boost'
                            ? replayBoosts
                            : 0;

                        return (
                          <div
                            key={item.id}
                            data-testid={`shop-item-${item.id}`}
                            className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                              isEquipped
                                ? 'bg-gradient-to-br from-purple-950/60 to-emerald-950/40 border-emerald-400/60 shadow-md shadow-emerald-500/10'
                                : isOwned
                                ? 'bg-slate-800/80 border-purple-500/40'
                                : 'bg-slate-800/60 border-slate-700/80 hover:border-slate-600'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-2xl p-1.5 rounded-xl bg-slate-900 border border-slate-700 shrink-0">
                                    {item.icon}
                                  </span>
                                  <div>
                                    <span className="text-xs font-black text-white block">{item.name}</span>
                                    {item.previewBadge && (
                                      <span className="text-[9px] font-bold uppercase tracking-wider text-purple-300">
                                        {item.previewBadge}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
                                  {item.cost} Aura
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-relaxed">{item.description}</p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              {isPowerUp ? (
                                <span className="text-[10px] font-bold text-cyan-300">
                                  Owned: {powerUpCount}
                                </span>
                              ) : isEquipped ? (
                                <span className="text-[10px] font-black text-emerald-300 uppercase">
                                  ✓ Equipped
                                </span>
                              ) : isOwned ? (
                                <span className="text-[10px] font-black text-purple-300 uppercase">
                                  ✓ Owned
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">
                                  {canAfford ? 'Ready to unlock' : `Need ${(item.cost - auraState.points).toLocaleString()} more`}
                                </span>
                              )}

                              {isCosmetic && isEquipped ? (
                                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[11px]">
                                  Equipped
                                </span>
                              ) : isCosmetic && isOwned ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleEquipCosmetic(
                                      item.id,
                                      item.category as 'tuck-skin' | 'chart-theme',
                                      item.name
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] transition-colors cursor-pointer"
                                >
                                  Equip
                                </button>
                              ) : isEra && isOwned ? (
                                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[11px]">
                                  Owned
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => handleBuyItem(item)}
                                  className={`px-3 py-1.5 rounded-lg font-black text-[11px] transition-all ${
                                    canAfford
                                      ? 'bg-gradient-to-r from-amber-400 to-pink-500 hover:from-amber-300 hover:to-pink-400 text-slate-950 cursor-pointer shadow-sm'
                                      : 'bg-slate-700/70 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  Buy • {item.cost} Aura
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <>
              {/* 7-Day Streak Milestone Track */}
              <div
                data-testid="streak-milestone-track"
                className="p-4 rounded-2xl bg-gradient-to-br from-slate-800/80 via-indigo-950/50 to-slate-900 border border-amber-400/30 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <span>🔥</span>
                      <span>7-Day Streak Milestone Chests</span>
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Check in daily to unlock the Day 3 Mystery Chest (+200 Aura), Day 5 Streak Shield, and Day 7 Mega Chest (+500 Aura)!
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400/20 text-amber-300 border border-amber-400/40">
                    {auraState.streakDays > 7 ? `Week ${streakWeekNumber} • ` : ''}
                    {completedCycleDays}/7 Days
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {STREAK_CHEST_MILESTONES.map((milestone) => {
                    const reached = milestone.day <= completedCycleDays;
                    const isNext = !hasClaimedToday && milestone.day === completedCycleDays + 1;

                    return (
                      <div
                        key={milestone.day}
                        data-testid={`streak-milestone-day-${milestone.day}`}
                        className={`p-2 rounded-xl border text-center flex flex-col items-center justify-between gap-1 transition-all ${
                          reached
                            ? milestone.isChest
                              ? 'bg-amber-400/20 border-amber-400/70 text-amber-100'
                              : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                            : isNext
                            ? 'bg-purple-500/20 border-purple-400/70 text-white ring-1 ring-purple-400/40'
                            : milestone.isChest
                            ? 'bg-slate-900/90 border-amber-500/30 text-slate-200'
                            : 'bg-slate-900/60 border-slate-800 text-slate-400'
                        }`}
                      >
                        <span className="text-[9px] font-black uppercase tracking-wider">
                          Day {milestone.day}
                        </span>
                        <span className="text-lg leading-none">
                          {reached
                            ? '✅'
                            : milestone.day === 3
                            ? '🎁'
                            : milestone.day === 5
                            ? '🛡️'
                            : milestone.day === 7
                            ? '👑'
                            : '🔥'}
                        </span>
                        <span className="text-[10px] font-bold leading-tight">
                          {milestone.isChest ? milestone.label : milestone.bonusTag}
                        </span>
                        {milestone.isChest && milestone.bonusTag && (
                          <span className="text-[9px] font-black text-amber-300 leading-tight">
                            {milestone.bonusTag}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Gamified Access Actions */}
              {(onOpenDailyDrop || onOpenLeaderboard) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {onOpenDailyDrop && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDailyDrop();
                      }}
                      className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-purple-600/10 to-pink-500/20 hover:from-amber-500/30 hover:to-pink-500/30 border border-amber-400/40 text-left transition-all group cursor-pointer shadow-md"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl group-hover:scale-115 transition-transform">🎁</span>
                        <div>
                          <span className="text-xs font-black text-amber-300 block">3-Card Lucky Drop</span>
                          <span className="text-[10px] text-purple-300">Daily Mystery Loot</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-2">
                        Pick a mystery card to win up to +2,500 Aura or Legendary multipliers!
                      </p>
                    </button>
                  )}

                  {onOpenLeaderboard && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLeaderboard();
                      }}
                      className="p-3.5 rounded-2xl bg-gradient-to-r from-cyan-500/20 via-indigo-600/10 to-blue-500/20 hover:from-cyan-500/30 hover:to-blue-500/30 border border-cyan-400/40 text-left transition-all group cursor-pointer shadow-md"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl group-hover:scale-115 transition-transform">💎</span>
                        <div>
                          <span className="text-xs font-black text-cyan-300 block">Aura Leaderboards</span>
                          <span className="text-[10px] text-cyan-400">Learners and school standings</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-2">
                        Compare your progress with the demo roster and see your school placement.
                      </p>
                    </button>
                  )}
                </div>
              )}

              {/* Refreshable Daily & Weekly Practice Quests */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <span>🎯</span>
                    <span>Practice quests</span>
                  </h3>
                  <span className="text-[10px] text-purple-300 uppercase font-bold tracking-wider">
                    Daily &amp; Weekly Refresh
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {auraState.quests.map((quest: AuraQuest) => {
                    const cadenceLabel = quest.cadence === 'weekly' ? 'Weekly' : 'Daily';
                    return (
                      <div
                        key={quest.id}
                        className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          quest.completed
                            ? 'bg-emerald-950/30 border-emerald-500/40'
                            : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl p-2 rounded-xl bg-slate-900 border border-slate-700 shrink-0">
                            {quest.icon}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {quest.title}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40">
                                +{Math.round(quest.rewardAura * auraState.multiplier)} AURA
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-slate-700/80 text-slate-300">
                                {cadenceLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {quest.description}
                            </p>
                          </div>
                        </div>

                        {quest.completed ? (
                          <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-xs shrink-0">
                            ✓ Done
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onNavigateTab(quest.targetTab);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shrink-0 transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                          >
                            <span>Go</span>
                            <span>→</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Aura Prestige Badges Showcase */}
              <div className="space-y-3">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <span>🏆</span>
                  <span>Aura Prestige Badges</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {auraState.badges.map((badge: AuraBadge) => (
                    <div
                      key={badge.id}
                      className={`p-3.5 rounded-2xl border transition-all space-y-1.5 ${
                        badge.unlocked
                          ? 'bg-gradient-to-br from-slate-800/90 to-purple-950/40 border-purple-500/40 shadow-xs'
                          : 'bg-slate-800/30 border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{badge.icon}</span>
                          <span className="text-xs font-black text-white">
                            {badge.title}
                          </span>
                        </div>
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                            badge.unlocked
                              ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                              : 'bg-slate-700 text-slate-400'
                          }`}
                        >
                          {badge.unlocked ? 'UNLOCKED' : 'LOCKED'}
                        </span>
                      </div>
                      <p className="text-[11px] text-purple-300 font-semibold">
                        "{badge.tagline}" • +{badge.auraBonus} Aura
                      </p>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        {badge.criteria}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Aura Philosophy / Teen Financial Rulebook */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/40 to-indigo-950/40 border border-blue-800/40 text-xs space-y-1.5">
                <div className="flex items-center gap-2 text-blue-300 font-bold">
                  <span>💡</span>
                  <span>The Financial Aura Law</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  In real wealth building, aura is earned through patience and compound APY math. Skipping high-fee debt, buying broad index funds (SPY), and testing strategies before risking real cash gives you infinite aura. Chasing meme hype loses aura every single time!
                </p>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Close Aura Hub
          </button>
        </div>
      </div>
    </div>
  );
}

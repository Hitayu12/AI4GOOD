import { useEffect, useId, useState } from 'react';
import { TabOverviewModal } from '../../components/common/TabOverviewModal';
import { questTracker } from '../gamification/questTrackerService';
import { soundFx } from '../gamification/soundFxService';
import { isRecord, learnerStorageKey, readPractice, writePractice } from '../practiceStorage';
import { Tuck } from '../home/Tuck';
import paydayCover from '../home/payday-cover.jpg';
import '../home/campaign.css';
import {
  BOUNDS,
  CalculatorMode,
  CalculatorResult,
  calculateGrowth,
  formatCurrency,
  validateCalculatorInputs,
  calculateThreeWayComparison,
  calculateGoalTimeline,
  calculateCompoundingTippingPoint,
  adjustForInflation,
  ThreeWayComparison,
  GoalTimelineResult,
} from './calculatorMath';

export type CalculatorPreset = {
  startingAmount: number;
  monthlyContribution: number;
  annualRatePercent: number;
  horizonMonths: number;
};

type GoalScenario = {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  badge: string;
  mode: CalculatorMode;
  start: number;
  monthly: number;
  rate: number;
  months: number;
  targetGoal: number;
  idleTheme: string;
  activeTheme: string;
  badgeTheme: string;
};

type LabScenario = {
  id: string;
  mode: CalculatorMode;
  start: number;
  monthly: number;
  rate: number;
  months: number;
  label: string;
};

const GOAL_CARDS: GoalScenario[] = [
  {
    id: 'boba',
    emoji: '🧋',
    title: 'Boba Stash',
    subtitle: 'Boba to Wealth · $150/mo · 10y',
    badge: 'POPULAR',
    mode: 'investment',
    start: 100,
    monthly: 150,
    rate: 8.5,
    months: 120,
    targetGoal: 25000,
    idleTheme: 'bg-[#f8fee7] border-[#cde785] border-b-[#a8d145] hover:bg-[#f2fcd6]',
    activeTheme: 'bg-[#ecfccb] border-[#58cc02] border-b-[#46a302] ring-2 ring-[#58cc02]/25',
    badgeTheme: 'bg-[#dbfb84] text-[#272047]',
  },
  {
    id: 'car',
    emoji: '🚗',
    title: 'First Car',
    subtitle: '$200/mo · 3 yrs · 4.5% APY',
    badge: 'RIDE',
    mode: 'savings',
    start: 1500,
    monthly: 200,
    rate: 4.5,
    months: 36,
    targetGoal: 9000,
    idleTheme: 'bg-[#fff9eb] border-[#f4d58d] border-b-[#e5b856] hover:bg-[#fff3d6]',
    activeTheme: 'bg-[#fef3c7] border-[#f59e0b] border-b-[#d97706] ring-2 ring-[#f59e0b]/25',
    badgeTheme: 'bg-[#fde68a] text-[#78350f]',
  },
  {
    id: 'hysa',
    emoji: '🛡️',
    title: 'Emergency Fund',
    subtitle: '$100/mo · 1 yr · 4.5% APY',
    badge: 'SAFE',
    mode: 'savings',
    start: 1000,
    monthly: 100,
    rate: 4.5,
    months: 12,
    targetGoal: 2000,
    idleTheme: 'bg-[#f0fdf4] border-[#b7e4c7] border-b-[#74c69d] hover:bg-[#e3f9ec]',
    activeTheme: 'bg-[#dcfce7] border-[#22c55e] border-b-[#16a34a] ring-2 ring-[#22c55e]/25',
    badgeTheme: 'bg-[#bbf7d0] text-[#14532d]',
  },
  {
    id: 'etf',
    emoji: '🌴',
    title: 'Wealth Bag',
    subtitle: '$200/mo · 5 yrs · 8% ETF',
    badge: 'GROWTH',
    mode: 'investment',
    start: 1000,
    monthly: 200,
    rate: 8.0,
    months: 60,
    targetGoal: 15000,
    idleTheme: 'bg-[#f7f4ff] border-[#d8cbf8] border-b-[#b79ef4] hover:bg-[#efeaff]',
    activeTheme: 'bg-[#ede9fe] border-[#7c3aed] border-b-[#5b21b6] ring-2 ring-[#7c3aed]/25',
    badgeTheme: 'bg-[#ddd6fe] text-[#3b0764]',
  },
];

const LAB_SCENARIOS: LabScenario[] = [
  {
    id: 'contract-ref',
    mode: 'investment',
    start: 1000,
    monthly: 0,
    rate: 12.0,
    months: 12,
    label: 'High-Growth ETF Check (12%)',
  },
  {
    id: 'downturn',
    mode: 'investment',
    start: 1000,
    monthly: 50,
    rate: -10.0,
    months: 12,
    label: 'Market Downturn (-10%)',
  },
];

function fieldNumber(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value);
}

type StoredCalculatorInputs = {
  mode: CalculatorMode;
  startingAmountStr: string;
  monthlyContributionStr: string;
  annualRateStr: string;
  horizonStr: string;
  targetGoalBalanceStr: string;
  adjustInflation: boolean;
  extraMonthly: number;
};

function isStoredCalculatorInputs(value: unknown): value is StoredCalculatorInputs {
  return (
    isRecord(value) &&
    (value.mode === 'savings' || value.mode === 'investment') &&
    typeof value.startingAmountStr === 'string' &&
    typeof value.monthlyContributionStr === 'string' &&
    typeof value.annualRateStr === 'string' &&
    typeof value.horizonStr === 'string' &&
    typeof value.targetGoalBalanceStr === 'string' &&
    typeof value.adjustInflation === 'boolean' &&
    typeof value.extraMonthly === 'number' &&
    Number.isFinite(value.extraMonthly)
  );
}

function getTuckSpeech(
  result: CalculatorResult | null,
  extraMonthly: number,
  difference: number | null
): string {
  if (!result) {
    return 'Tuck says: Whoa! Fix that highlighted number so I can calculate your bag! 🐾';
  }
  if (result.totalGrowth < 0) {
    return `Tuck says: Market dips shrink the bag (${formatCurrency(result.totalGrowth)}). Time + diversification help you bounce back! 🛡️`;
  }
  if (result.totalGrowth === 0) {
    return result.horizonMonths === 0
      ? 'Tuck says: 0 months means money is just sitting there! Add some time to let interest work. ⏳'
      : 'Tuck says: At 0% interest, you only get back what you deposit. Add a yield to let compound growth fly! 🚀';
  }
  if (extraMonthly > 0 && difference && difference > 0) {
    return `Tuck says: Supercharge! Adding just $${extraMonthly}/mo compounds an extra ${formatCurrency(difference)} into your bag! 🐕💰`;
  }
  return `Tuck says: That's ${result.formattedTotalGrowth} of pure free compound growth on top of your deposits! Good dog energy 🐾`;
}

type QuickChip = {
  label: string;
  value: number;
};

function NumberControlTile({
  id,
  emoji,
  label,
  valueStr,
  numericValue,
  onChange,
  onQuickSelect,
  min,
  max,
  step = 'any',
  sliderMin,
  sliderMax,
  sliderStep,
  sliderAriaLabel,
  chips,
  error,
  rightBadge,
  prefix,
  suffix,
}: {
  id: string;
  emoji: string;
  label: string;
  valueStr: string;
  numericValue: number;
  onChange: (next: string) => void;
  onQuickSelect: (val: number) => void;
  min: number;
  max: number;
  step?: string;
  sliderMin: number;
  sliderMax: number;
  sliderStep: number;
  sliderAriaLabel: string;
  chips: QuickChip[];
  error?: string;
  rightBadge?: string;
  prefix?: string;
  suffix?: string;
}) {
  const clampedSlider = Number.isFinite(numericValue)
    ? Math.min(sliderMax, Math.max(sliderMin, numericValue))
    : sliderMin;

  return (
    <div
      className={`rounded-2xl border-2 p-3 sm:p-3.5 transition-colors ${
        error
          ? 'bg-[#fff5f5] border-[#f43f5e]'
          : 'bg-white border-[#e5def6] hover:border-[#cbbcf2]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <label
          htmlFor={id}
          className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#222038] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-lg bg-[#f3effe] border border-[#dfd5f8] grid place-items-center text-xs shrink-0"
          >
            {emoji}
          </span>
          <span>{label}</span>
        </label>
        {rightBadge && (
          <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded-full bg-[#eee6ff] text-[#4f32a9] shrink-0">
            {rightBadge}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          {prefix && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-2.5 flex items-center text-xs font-black text-[#615d76]"
            >
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="number"
            step={step}
            min={min}
            max={max}
            value={valueStr}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`w-full rounded-xl border-2 py-1.5 font-mono font-black text-sm tabular-nums text-[#222038] focus:outline-none transition-colors ${
              prefix ? 'pl-6' : 'pl-2.5'
            } ${suffix ? 'pr-7' : 'pr-2.5'} ${
              error
                ? 'border-[#e11d48] bg-white focus:ring-2 focus:ring-[#fb7185]/40'
                : 'border-[#ddd5f3] bg-[#faf8ff] focus:border-[#5637ca] focus:bg-white'
            }`}
          />
          {suffix && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-2.5 flex items-center text-xs font-black text-[#615d76]"
            >
              {suffix}
            </span>
          )}
        </div>
      </div>

      {/* Quick-Tap Chips */}
      <div className="mt-2 flex flex-wrap gap-1">
        {chips.map((chip) => {
          const isActive = numericValue === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => onQuickSelect(chip.value)}
              className={`fw-quiet px-2 py-0.5 text-xs ${
                isActive
                  ? 'bg-[#272047] text-[#dbfb84] border-[#272047]'
                  : ''
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Smooth Tactile Slider */}
      <div className="mt-2">
        <input
          type="range"
          aria-label={sliderAriaLabel}
          min={sliderMin}
          max={sliderMax}
          step={sliderStep}
          value={clampedSlider}
          onChange={(e) => onQuickSelect(Number(e.target.value))}
          className="w-full h-2 bg-[#ece6fa] rounded-full appearance-none cursor-pointer accent-[#58cc02]"
        />
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 flex items-center gap-1 rounded-xl bg-[#ffe4e6] border border-[#fda4af] px-2.5 py-1 text-xs font-extrabold text-[#be123c]"
        >
          <span aria-hidden="true">⚠️</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function CalculatorView({
  preset,
  storageScope,
}: {
  preset?: CalculatorPreset;
  storageScope?: string;
}) {
  const baseId = useId().replace(/:/g, '');
  const liveAnnounceId = `${baseId}-live-output`;
  const inputsStorageKey = learnerStorageKey('calculator_inputs', storageScope);
  const [savedInputs] = useState<StoredCalculatorInputs | undefined>(() =>
    preset ? undefined : readPractice(inputsStorageKey, isStoredCalculatorInputs)
  );

  const [mode, setMode] = useState<CalculatorMode>(() => {
    if (preset) return 'investment';
    return savedInputs?.mode ?? 'savings';
  });

  const [startingAmountStr, setStartingAmountStr] = useState<string>(
    preset ? String(preset.startingAmount) : (savedInputs?.startingAmountStr ?? '1000')
  );
  const [monthlyContributionStr, setMonthlyContributionStr] = useState<string>(
    preset ? String(preset.monthlyContribution) : (savedInputs?.monthlyContributionStr ?? '100')
  );
  const [annualRateStr, setAnnualRateStr] = useState<string>(() => {
    if (preset) return String(preset.annualRatePercent);
    return savedInputs?.annualRateStr ?? '4.5';
  });
  const [horizonStr, setHorizonStr] = useState<string>(
    preset ? String(preset.horizonMonths) : (savedInputs?.horizonStr ?? '12')
  );

  const [extraMonthly, setExtraMonthly] = useState<number>(
    preset ? 0 : (savedInputs?.extraMonthly ?? 0)
  );
  const [targetGoalBalanceStr, setTargetGoalBalanceStr] = useState<string>(
    preset ? '10000' : (savedInputs?.targetGoalBalanceStr ?? '10000')
  );
  const [adjustInflation, setAdjustInflation] = useState<boolean>(
    preset ? false : (savedInputs?.adjustInflation ?? false)
  );
  const [activeSecondaryTab, setActiveSecondaryTab] = useState<'compare' | 'goal' | 'math'>('compare');
  const [tablePage, setTablePage] = useState<number>(0);
  const [showAllTableRows, setShowAllTableRows] = useState<boolean>(false);
  const [isOverviewOpen, setIsOverviewOpen] = useState<boolean>(false);

  useEffect(() => {
    if (preset) return;
    writePractice(inputsStorageKey, {
      mode,
      startingAmountStr,
      monthlyContributionStr,
      annualRateStr,
      horizonStr,
      targetGoalBalanceStr,
      adjustInflation,
      extraMonthly,
    } satisfies StoredCalculatorInputs);
  }, [
    preset,
    inputsStorageKey,
    mode,
    startingAmountStr,
    monthlyContributionStr,
    annualRateStr,
    horizonStr,
    targetGoalBalanceStr,
    adjustInflation,
    extraMonthly,
  ]);

  const startingAmount = fieldNumber(startingAmountStr);
  const monthlyContribution = fieldNumber(monthlyContributionStr);
  const annualRatePercent = fieldNumber(annualRateStr);
  const horizonMonths = fieldNumber(horizonStr);

  useEffect(() => {
    setTablePage(0);
  }, [horizonMonths]);

  const validation = validateCalculatorInputs({
    startingAmount,
    monthlyContribution,
    annualRatePercent,
    horizonMonths,
    mode,
  });

  const result: CalculatorResult | null = validation.isValid
    ? calculateGrowth({
        startingAmount,
        monthlyContribution,
        annualRatePercent,
        horizonMonths,
        mode,
      })
    : null;

  const boostValidation = validateCalculatorInputs({
    startingAmount,
    monthlyContribution: monthlyContribution + extraMonthly,
    annualRatePercent,
    horizonMonths,
    mode,
  });

  const boostResult: CalculatorResult | null =
    boostValidation.isValid && extraMonthly > 0
      ? calculateGrowth({
          startingAmount,
          monthlyContribution: monthlyContribution + extraMonthly,
          annualRatePercent,
          horizonMonths,
          mode,
        })
      : null;

  const difference =
    result && boostResult ? boostResult.finalBalance - result.finalBalance : null;

  const tuckSpeech = getTuckSpeech(result, extraMonthly, difference);

  const applyScenario = (
    nextMode: CalculatorMode,
    start: number,
    monthly: number,
    rate: number,
    months: number,
    targetGoal?: number
  ) => {
    setMode(nextMode);
    setStartingAmountStr(String(start));
    setMonthlyContributionStr(String(monthly));
    setAnnualRateStr(String(rate));
    setHorizonStr(String(months));
    if (targetGoal) setTargetGoalBalanceStr(String(targetGoal));
    questTracker.recordCalculatorUsed(storageScope);
  };

  const isScenarioActive = (
    checkMode: CalculatorMode,
    start: number,
    monthly: number,
    rate: number,
    months: number
  ) =>
    mode === checkMode &&
    startingAmount === start &&
    monthlyContribution === monthly &&
    annualRatePercent === rate &&
    horizonMonths === months;

  const totalDeposits = result ? result.startingAmount + result.totalContributions : 0;
  const multiplier = result && totalDeposits > 0 ? result.finalBalance / totalDeposits : null;
  const isLoss = result ? result.totalGrowth < 0 : false;
  const cashSharePct = result
    ? result.finalBalance === 0 && totalDeposits === 0
      ? 0
      : isLoss
        ? totalDeposits > 0
          ? Math.max(0, Math.min(100, (Math.max(0, result.finalBalance) / totalDeposits) * 100))
          : 0
        : result.finalBalance > 0
          ? Math.max(0, Math.min(100, (totalDeposits / result.finalBalance) * 100))
          : 100
    : 0;
  const growthOrLossSharePct = result
    ? result.finalBalance === 0 && totalDeposits === 0
      ? 0
      : isLoss
        ? totalDeposits > 0
          ? Math.max(0, Math.min(100, (Math.abs(result.totalGrowth) / totalDeposits) * 100))
          : 0
        : result.finalBalance > 0
          ? Math.max(0, Math.min(100, (result.totalGrowth / result.finalBalance) * 100))
          : 0
    : 0;

  const targetGoalNum = parseFloat(targetGoalBalanceStr) || 10000;
  const progressToGoalPct =
    result && targetGoalNum > 0
      ? Math.min(100, Math.max(0, Math.round((result.finalBalance / targetGoalNum) * 100)))
      : 0;

  const threeWay: ThreeWayComparison | null =
    validation.isValid && startingAmount >= 0 && monthlyContribution >= 0 && horizonMonths > 0
      ? calculateThreeWayComparison(startingAmount, monthlyContribution, horizonMonths)
      : null;

  const goalTimeline: GoalTimelineResult | null =
    validation.isValid && targetGoalNum > 0
      ? calculateGoalTimeline(
          startingAmount,
          monthlyContribution,
          annualRatePercent,
          targetGoalNum
        )
      : null;

  const tipping = result ? calculateCompoundingTippingPoint(result) : null;

  const inflationData =
    result && horizonMonths > 0
      ? adjustForInflation(result.finalBalance, horizonMonths, 3.0)
      : null;

  return (
    <div className="space-y-4 max-w-6xl mx-auto text-[#222038]">
      <TabOverviewModal
        tab="calculator"
        isOpen={isOverviewOpen}
        onClose={() => setIsOverviewOpen(false)}
      />

      {/* 1. Header matching Mission Map */}
      <header className="fw-section-heading flex-wrap">
        <div className="min-w-0">
          <p className="fw-kicker">Wealth growth simulator</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#17122e]">
            {mode === 'savings'
              ? 'High-Yield Savings & CD Calculator'
              : 'Investment Growth Calculator'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#f3effa] max-w-full"
            role="tablist"
            aria-label="Calculator Mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'savings'}
              onClick={() => {
                setMode('savings');
                if (parseFloat(annualRateStr) < 0) setAnnualRateStr('5.0');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'savings'
                  ? 'bg-white text-[#222038] shadow-xs'
                  : 'text-[#615d76] hover:text-[#222038]'
              }`}
            >
              🏦 Safe Savings / CD
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'investment'}
              onClick={() => setMode('investment')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'investment'
                  ? 'bg-white text-[#222038] shadow-xs'
                  : 'text-[#615d76] hover:text-[#222038]'
              }`}
            >
              📈 Investment Growth
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsOverviewOpen(true)}
            aria-label="What is Calculators Tab?"
            className="fw-quiet text-xs shrink-0"
          >
            💡 Guide
          </button>
        </div>
      </header>

      {/* 2. Goal Presets Grid matching Mission Map */}
      <section aria-label="Pick a money goal" className="space-y-3">
        <header className="fw-section-heading flex-wrap">
          <div className="min-w-0">
            <p className="fw-kicker">Goal presets</p>
            <h2 className="text-xl font-black text-[#222038]">Pick a Goal Card (Tap to Load)</h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {LAB_SCENARIOS.map((lab) => {
              const active = isScenarioActive(lab.mode, lab.start, lab.monthly, lab.rate, lab.months);
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => applyScenario(lab.mode, lab.start, lab.monthly, lab.rate, lab.months)}
                  className={`fw-quiet text-xs ${
                    active ? 'bg-[#272047] text-[#dbfb84] border-[#272047]' : ''
                  }`}
                >
                  {lab.label}
                </button>
              );
            })}
          </div>
        </header>

        <div className="fw-mission-grid">
          {GOAL_CARDS.map((card) => {
            const active = isScenarioActive(
              card.mode,
              card.start,
              card.monthly,
              card.rate,
              card.months
            );
            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  soundFx.playCoinPing();
                  applyScenario(
                    card.mode,
                    card.start,
                    card.monthly,
                    card.rate,
                    card.months,
                    card.targetGoal
                  );
                }}
                className={`fw-panel fw-mission-tile transition-all ${
                  active ? 'ring-2 ring-[#7c5bea] shadow-sm bg-[#faf8ff]' : ''
                }`}
              >
                <span className="fw-tile fw-lavender" aria-hidden="true">
                  {card.emoji}
                </span>
                <span className="fw-mission-copy">
                  <small>{card.subtitle}</small>
                  <strong>{card.title}</strong>
                </span>
                <span className="fw-mission-indicator">
                  {active ? '✓' : '▶'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Main Clean Board: Inputs (5 cols) + Output & Tuck Feedback (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Input Controls */}
        <section aria-label="Adjust your numbers" className="lg:col-span-5 space-y-2.5">
          <form onSubmit={(e) => e.preventDefault()} className="space-y-2.5">
            <NumberControlTile
              id={`${baseId}-start`}
              emoji="💵"
              label="Starting Cash ($)"
              valueStr={startingAmountStr}
              numericValue={startingAmount}
              onChange={setStartingAmountStr}
              onQuickSelect={(val) => {
                setStartingAmountStr(String(val));
                questTracker.recordCalculatorUsed(storageScope);
              }}
              min={BOUNDS.MIN_STARTING_AMOUNT}
              max={BOUNDS.MAX_STARTING_AMOUNT}
              sliderMin={0}
              sliderMax={10000}
              sliderStep={100}
              sliderAriaLabel="Initial cash slider"
              prefix="$"
              chips={[
                { label: '$0', value: 0 },
                { label: '$500', value: 500 },
                { label: '$1k', value: 1000 },
                { label: '$5k', value: 5000 },
              ]}
              error={validation.errors.startingAmount}
            />

            <NumberControlTile
              id={`${baseId}-monthly`}
              emoji="🪙"
              label="Monthly Contribution ($)"
              valueStr={monthlyContributionStr}
              numericValue={monthlyContribution}
              onChange={setMonthlyContributionStr}
              onQuickSelect={(val) => {
                setMonthlyContributionStr(String(val));
                questTracker.recordCalculatorUsed(storageScope);
              }}
              min={BOUNDS.MIN_MONTHLY_CONTRIBUTION}
              max={BOUNDS.MAX_MONTHLY_CONTRIBUTION}
              sliderMin={0}
              sliderMax={1000}
              sliderStep={25}
              sliderAriaLabel="Monthly deposit slider"
              prefix="$"
              chips={[
                { label: '$0', value: 0 },
                { label: '$50', value: 50 },
                { label: '$150', value: 150 },
                { label: '$300', value: 300 },
              ]}
              error={validation.errors.monthlyContribution}
            />

            <NumberControlTile
              id={`${baseId}-rate`}
              emoji="⚡"
              label={
                mode === 'savings' ? 'Annual Interest Rate / APY (%)' : 'Projected Annual Return (%)'
              }
              valueStr={annualRateStr}
              numericValue={annualRatePercent}
              onChange={setAnnualRateStr}
              onQuickSelect={(val) => {
                setAnnualRateStr(String(val));
                questTracker.recordCalculatorUsed(storageScope);
              }}
              min={mode === 'savings' ? BOUNDS.MIN_SAVINGS_RATE : BOUNDS.MIN_INVESTMENT_RATE}
              max={BOUNDS.MAX_SAVINGS_RATE}
              step="0.01"
              sliderMin={mode === 'savings' ? 0 : -20}
              sliderMax={15}
              sliderStep={0.5}
              sliderAriaLabel="Rate slider"
              suffix="%"
              chips={
                mode === 'savings'
                  ? [
                      { label: '0%', value: 0 },
                      { label: '4.5%', value: 4.5 },
                      { label: '5.5%', value: 5.5 },
                      { label: '8%', value: 8 },
                    ]
                  : [
                      { label: '4.5%', value: 4.5 },
                      { label: '8% ETF', value: 8 },
                      { label: '10%', value: 10 },
                      { label: '12%', value: 12 },
                    ]
              }
              error={validation.errors.annualRatePercent}
            />

            <NumberControlTile
              id={`${baseId}-horizon`}
              emoji="⏳"
              label="How Long (Months)"
              valueStr={horizonStr}
              numericValue={horizonMonths}
              onChange={setHorizonStr}
              onQuickSelect={(val) => {
                setHorizonStr(String(val));
                questTracker.recordCalculatorUsed(storageScope);
              }}
              min={BOUNDS.MIN_HORIZON_MONTHS}
              max={BOUNDS.MAX_HORIZON_MONTHS}
              step="1"
              sliderMin={0}
              sliderMax={360}
              sliderStep={6}
              sliderAriaLabel="Timeline slider"
              rightBadge={
                Number.isFinite(horizonMonths) ? `${(horizonMonths / 12).toFixed(1)} yrs` : '0.0 yrs'
              }
              chips={[
                { label: '1 yr', value: 12 },
                { label: '3 yr', value: 36 },
                { label: '5 yr', value: 60 },
                { label: '10 yr', value: 120 },
                { label: '30 yr', value: 360 },
              ]}
              error={validation.errors.horizonMonths}
            />
          </form>
        </section>

        {/* Right: Outcome Hero Card + Tuck Co-Pilot */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* Outcome Card matching Mission Map */}
          {result ? (
            <div className="space-y-3" aria-live="polite" id={liveAnnounceId}>
              <section className="fw-panel p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="fw-kicker">Projected Final Balance</span>
                  {multiplier !== null && multiplier >= 1.15 && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#e3f3d9] text-[#285137]">
                      🚀 {multiplier.toFixed(1)}× Your Deposits
                    </span>
                  )}
                </div>

                <p className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-[#17122e]">
                  {result.formattedFinalBalance}
                </p>

                {/* Clean .fw-facts metrics */}
                <div className="fw-facts">
                  <div>
                    <dt>Starting Cash</dt>
                    <dd>{formatCurrency(result.startingAmount)}</dd>
                  </div>
                  <div>
                    <dt>Monthly Contribution</dt>
                    <dd>{result.formattedTotalContributions}</dd>
                  </div>
                  <div>
                    <dt>{result.totalGrowth < 0 ? 'Projected Loss' : 'Free Growth'}</dt>
                    <dd className={result.totalGrowth >= 0 ? 'text-[#285137]' : 'text-[#7b402a]'}>
                      {result.formattedTotalGrowth}
                    </dd>
                  </div>
                </div>

                {/* Visual Growth Meter: Your Cash vs Free Growth / Projected Loss */}
                <div className="mt-4 space-y-1.5" aria-label="Cash versus growth breakdown">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[#222038]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#5637ca] inline-block" aria-hidden="true" />
                      <span>
                        Your Cash ({formatCurrency(totalDeposits)} · {Math.round(cashSharePct)}%)
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        isLoss ? 'text-[#be123c]' : 'text-[#15803d]'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full inline-block ${
                          isLoss ? 'bg-[#f43f5e]' : 'bg-[#58cc02]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {isLoss
                          ? `Projected Loss (${result.formattedTotalGrowth} · ${Math.round(growthOrLossSharePct)}%)`
                          : `Free Growth (+${result.formattedTotalGrowth} · ${Math.round(growthOrLossSharePct)}%)`}
                      </span>
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-[#ece6fa] overflow-hidden flex">
                    <div
                      className="h-full bg-[#5637ca] transition-all duration-300"
                      style={{ width: `${cashSharePct}%` }}
                    />
                    {growthOrLossSharePct > 0 && (
                      <div
                        className={`h-full transition-all duration-300 ${
                          isLoss ? 'bg-[#f43f5e]' : 'bg-[#58cc02]'
                        }`}
                        style={{ width: `${growthOrLossSharePct}%` }}
                      />
                    )}
                  </div>
                </div>

                {/* Today's Money & Inflation Reality Check */}
                <div className="mt-3.5 pt-3 border-t border-[#e8e4f1] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#615d76]">Today&apos;s Money:</span>
                    <button
                      type="button"
                      onClick={() => setAdjustInflation(false)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        !adjustInflation
                          ? 'bg-[#272047] text-[#dbfb84]'
                          : 'bg-[#f3effa] text-[#615d76] hover:text-[#222038]'
                      }`}
                    >
                      💵 Future Dollars
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustInflation(true)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        adjustInflation
                          ? 'bg-[#272047] text-[#dbfb84]'
                          : 'bg-[#f3effa] text-[#615d76] hover:text-[#222038]'
                      }`}
                    >
                      🛡️ Adjust for Inflation (3.0% avg)
                    </button>
                  </div>
                </div>

                {adjustInflation && inflationData && (
                  <div className="mt-3 p-3 rounded-xl bg-[#fff7ed] border border-[#ffedd5] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs animate-fadeIn">
                    <div>
                      <span className="font-bold text-[#9a3412]">In Today&apos;s Money:</span>{' '}
                      <strong className="text-sm font-black font-mono text-[#7c2d12]">
                        {inflationData.formattedRealPurchasingPower}
                      </strong>
                    </div>
                    <span className="text-[11px] font-bold text-[#c2410c]">
                      -{inflationData.formattedPurchasingPowerLoss} estimated inflation erosion
                    </span>
                  </div>
                )}
              </section>

              {/* ONE Reactive Coach Tuck Companion Dialogue */}
              <section
                aria-label="Tuck compound growth commentary"
                className="fw-panel p-4 flex items-center gap-3.5 bg-gradient-to-r from-[#faf8ff] to-[#f4fde8]"
              >
                <div className="w-14 h-14 rounded-xl bg-white border border-[#dfd5f8] grid place-items-center p-1 shrink-0">
                  <Tuck className="w-full h-full object-contain" />
                </div>

                <div className="min-w-0 flex-1">
                  <span className="fw-kicker !text-[10px] block text-[#5637ca]">
                    🐾 Coach Tuck
                  </span>
                  <p className="text-xs sm:text-sm font-semibold text-[#222038] leading-snug">
                    {tuckSpeech}
                  </p>
                </div>
              </section>

              {/* Extra Monthly Boost Mini-Game */}
              <div className="fw-panel p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="extra-monthly" className="text-xs font-bold text-[#222038]">
                    What if you add {formatCurrency(extraMonthly)} more each month?
                  </label>
                  <div className="flex items-center gap-1">
                    {[0, 25, 50, 100].map((boost) => (
                      <button
                        key={boost}
                        type="button"
                        onClick={() => setExtraMonthly(boost)}
                        className={`fw-quiet px-2.5 py-0.5 text-xs ${
                          extraMonthly === boost
                            ? 'bg-[#272047] text-[#dbfb84] border-[#272047]'
                            : ''
                        }`}
                      >
                        +${boost}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <input
                    id="extra-monthly"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={extraMonthly}
                    onChange={(event) => setExtraMonthly(Number(event.target.value))}
                    className="flex-1 h-2 bg-[#ece6fa] rounded-full appearance-none cursor-pointer accent-[#5637ca]"
                  />
                  <p className="text-xs font-bold text-[#524b6b] shrink-0">
                    {difference === null ? (
                      <span className="text-[#be123c]">Exceeds limit</span>
                    ) : (
                      <>
                        Boost:{' '}
                        <output
                          htmlFor="extra-monthly"
                          className="font-black text-[#15803d] font-mono tabular-nums"
                        >
                          {formatCurrency(difference)}
                        </output>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* 3 Crisp Secondary Tabs */}
              <div className="space-y-3">
                <div
                  role="tablist"
                  aria-label="Calculator deep dives"
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#f3effa] border border-[#e5def6]"
                >
                  {[
                    { id: 'compare' as const, label: '🏦 Compare Banks' },
                    { id: 'goal' as const, label: '🎯 Hit My Goal' },
                    { id: 'math' as const, label: '📊 Math & Table' },
                  ].map((tabItem) => {
                    const selected = activeSecondaryTab === tabItem.id;
                    return (
                      <button
                        key={tabItem.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveSecondaryTab(tabItem.id)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer text-center ${
                          selected
                            ? 'bg-white text-[#222038] shadow-xs border border-[#ddd5f3]'
                            : 'text-[#615d76] hover:text-[#222038]'
                        }`}
                      >
                        {tabItem.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tab 1: Compare Banks (3-Way Reality Check) */}
                {activeSecondaryTab === 'compare' && (
                  <div role="tabpanel" aria-label="Compare Banks">
                    {threeWay ? (
                      <section
                        aria-label="Where to Put Your Money Comparison"
                        className="fw-panel p-5 space-y-3 bg-gradient-to-br from-white to-[#faf8ff]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="fw-kicker !text-[10px] text-[#5637ca]">The Reality Check</span>
                            <h3 className="text-base font-black text-[#222038]">
                              Where to Put Your Money
                            </h3>
                          </div>
                          <span className="text-xs font-bold text-[#615d76]">
                            Same ${monthlyContribution}/mo deposit over {horizonMonths} mos
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {/* Megabank */}
                          <div className="p-3 rounded-xl border border-[#e8e4f1] bg-[#faf9fc] space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#615d76]">🏦 Big Bank</span>
                              <span className="font-mono text-[11px] text-[#8c889f]">0.01% APY</span>
                            </div>
                            <p className="text-base sm:text-lg font-black font-mono text-[#222038]">
                              {threeWay.formattedBankFinalBalance}
                            </p>
                            <p className="text-[10px] font-semibold text-[#8c889f]">
                              Traditional checking trap
                            </p>
                          </div>

                          {/* HYSA */}
                          <div className="p-3 rounded-xl border-2 border-[#58cc02] bg-[#f8fee7] space-y-1 shadow-xs">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-black text-[#285137]">🛡️ High-Yield</span>
                              <span className="font-mono font-bold text-[11px] text-[#285137]">4.50% APY</span>
                            </div>
                            <p className="text-base sm:text-lg font-black font-mono text-[#15803d]">
                              {threeWay.formattedHysaFinalBalance}
                            </p>
                            <p className="text-[10px] font-bold text-[#285137]">
                              Variable rate · FDIC-insured principal
                            </p>
                          </div>

                          {/* S&P 500 ETF */}
                          <div className="p-3 rounded-xl border border-[#d8cbf8] bg-[#f7f4ff] space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#4f32a9]">📈 S&P 500 ETF</span>
                              <span className="font-mono text-[11px] text-[#5637ca]">8.50% Hist.</span>
                            </div>
                            <p className="text-base sm:text-lg font-black font-mono text-[#4f32a9]">
                              {threeWay.formattedEtfFinalBalance}
                            </p>
                            <p className="text-[10px] font-semibold text-[#5637ca]">
                              Long-term wealth creator
                            </p>
                          </div>
                        </div>

                        {/* Money Left on the Table Banner */}
                        <div className="p-3 rounded-xl bg-[#ecfccb] border border-[#bef264] flex items-center gap-2.5 text-xs text-[#285137] font-bold">
                          <span className="text-lg" aria-hidden="true">💸</span>
                          <div>
                            <strong className="block text-xs font-black text-[#166534]">
                              Money Left on the Table:
                            </strong>
                            <span>Leaving your savings in a 0.01% big bank account loses you </span>
                            <strong className="font-black underline decoration-[#58cc02] text-[#166534]">
                              {threeWay.formattedMoneyLeftOnTableHysa}
                            </strong>
                            <span> in free interest vs. an HYSA (or </span>
                            <strong className="font-black underline decoration-[#7c3aed] text-[#4f32a9]">
                              {threeWay.formattedMoneyLeftOnTableEtf}
                            </strong>
                            <span> vs. an S&P 500 ETF)!</span>
                          </div>
                        </div>

                        <p className="text-[11px] font-semibold text-[#615d76]">
                          🏦 <strong>Safe Savings note:</strong> Variable APY (HYSA) or Fixed APY (CD) — FDIC insures deposits up to $250,000.
                        </p>
                      </section>
                    ) : (
                      <section className="fw-panel p-5 text-xs font-semibold text-[#615d76]">
                        Set <strong>How Long (Months)</strong> to at least 1 month to compare Big Bank, High-Yield, and S&amp;P 500 ETF returns.
                      </section>
                    )}
                  </div>
                )}

                {/* Tab 2: Hit My Goal (Goal Solver & Target Timeline) */}
                {activeSecondaryTab === 'goal' && (
                  <div role="tabpanel" aria-label="Hit My Goal">
                    <section
                      aria-label="When Do I Hit My Goal"
                      className="fw-panel p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#f4c6a8] shrink-0 bg-[#fff5ea]">
                            <img
                              src={paydayCover}
                              alt="Maya goal solver"
                              className="w-full h-full object-cover object-[76%_22%] scale-125"
                            />
                          </div>
                          <div>
                            <span className="fw-kicker !text-[10px] text-[#5637ca]">When Do I Hit My Goal?</span>
                            <h3 className="text-sm font-black text-[#222038]">
                              Target Goal: {formatCurrency(targetGoalNum)}
                            </h3>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          {[1000, 2500, 5000, 10000, 25000].map((goal) => (
                            <button
                              key={goal}
                              type="button"
                              aria-label={`Target goal $${goal >= 1000 ? `${goal / 1000}k` : goal}`}
                              onClick={() => setTargetGoalBalanceStr(String(goal))}
                              className={`fw-quiet px-2 py-0.5 text-xs ${
                                targetGoalNum === goal
                                  ? 'bg-[#272047] text-[#dbfb84] border-[#272047]'
                                  : ''
                              }`}
                            >
                              ${goal >= 1000 ? `${goal / 1000}k` : goal}
                            </button>
                          ))}
                        </div>
                      </div>

                      {goalTimeline && (
                        <div className="p-3 rounded-xl bg-[#faf9fc] border border-[#e8e4f1] space-y-1.5 text-xs">
                          {goalTimeline.alreadyAchieved ? (
                            <p className="font-bold text-[#15803d]">
                              🎉 Goal already achieved with your starting cash!
                            </p>
                          ) : goalTimeline.isAchievable ? (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#4b4563]">
                                  Estimated Time to Reach {formatCurrency(targetGoalNum)}:
                                </span>
                                <strong className="font-mono text-sm font-black text-[#222038]">
                                  {goalTimeline.monthsNeeded} months ({goalTimeline.yearsNeeded} yrs)
                                </strong>
                              </div>
                              {goalTimeline.monthsSavedVsCash > 0 && (
                                <p className="font-bold text-[#285137] bg-[#e3f3d9] px-2 py-1 rounded-md">
                                  🚀 Compound growth reaches this goal <strong>{goalTimeline.monthsSavedVsCash} months sooner</strong> than saving cash alone!
                                </p>
                              )}
                              {goalTimeline.monthsSavedVsCash < 0 && (
                                <p className="font-bold text-[#9a3412] bg-[#ffedd5] px-2 py-1 rounded-md">
                                  📉 Takes {Math.abs(goalTimeline.monthsSavedVsCash)}{' '}
                                  {Math.abs(goalTimeline.monthsSavedVsCash) === 1 ? 'month' : 'months'} longer due to negative returns than 0% cash.
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-[#be123c] font-semibold">
                              {goalTimeline.unreachableReason ??
                                'Enter a monthly contribution or rate to project a goal timeline.'}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-[#222038]">
                          <span>Goal Progress: {progressToGoalPct}%</span>
                          <span className="font-mono text-[#615d76]">
                            {result.formattedFinalBalance} / {formatCurrency(targetGoalNum)}
                          </span>
                        </div>
                        <progress
                          aria-label="Goal Progress"
                          value={Math.min(100, progressToGoalPct)}
                          max={100}
                          className="w-full h-2 rounded-full overflow-hidden accent-[#7c5bea]"
                        />
                      </div>
                    </section>
                  </div>
                )}

                {/* Tab 3: Math & Table (Compounding Milestones + Paginated Breakdown) */}
                {activeSecondaryTab === 'math' && (
                  <div role="tabpanel" aria-label="Math and Table" className="space-y-3">
                    {tipping && (
                      <section
                        aria-label="Compounding Milestones"
                        className="fw-panel p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gradient-to-r from-[#faf8ff] to-[#f5f9ff]"
                      >
                        <div className="space-y-1">
                          <span className="fw-kicker !text-[10px] text-[#5637ca]">
                            🎯 Compounding Tipping Point
                          </span>
                          {tipping.tippingPointMonth ? (
                            <p className="text-xs font-semibold text-[#222038] leading-snug">
                              Reached in <strong>Month {tipping.tippingPointMonth}</strong> (Yr {(tipping.tippingPointMonth / 12).toFixed(1)})! At this point, monthly interest surpasses your out-of-pocket monthly deposit.
                            </p>
                          ) : (
                            <p className="text-xs font-semibold text-[#615d76] leading-snug">
                              Keep depositing consistently to reach the crossover where monthly interest outpaces your deposit!
                            </p>
                          )}
                        </div>

                        <div className="space-y-1 sm:border-l sm:border-[#e8e4f1] sm:pl-3">
                          <span className="fw-kicker !text-[10px] text-[#5637ca]">
                            ⏳ Rule of 72 Doubling Clock
                          </span>
                          {tipping.ruleOf72Years ? (
                            <p className="text-xs font-semibold text-[#222038] leading-snug">
                              At a <strong>{annualRatePercent}%</strong> return rate, your balance doubles every <strong>~{tipping.ruleOf72Years} years</strong> on pure compound growth!
                            </p>
                          ) : (
                            <p className="text-xs font-semibold text-[#615d76] leading-snug">
                              At 0% or negative yield, cash does not double from interest alone.
                            </p>
                          )}
                        </div>
                      </section>
                    )}

                    {(() => {
                      const PAGE_SIZE = 24;
                      const totalRows = result.breakdown.length;
                      const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
                      const currentPage = Math.min(tablePage, totalPages - 1);
                      const startIdx = showAllTableRows ? 0 : currentPage * PAGE_SIZE;
                      const endIdx = showAllTableRows ? totalRows : Math.min(totalRows, startIdx + PAGE_SIZE);
                      const visibleRows = result.breakdown.slice(startIdx, endIdx);

                      return (
                        <div className="rounded-2xl border-2 border-[#e8e4f1] bg-white p-3 sm:p-4 shadow-sm overflow-x-auto animate-fadeIn">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div>
                              <h4 className="text-xs font-black text-[#222038] uppercase tracking-wider">
                                Month-by-Month Breakdown
                              </h4>
                              <p className="text-[11px] font-bold text-[#615d76]">
                                Showing months {totalRows === 0 ? 0 : startIdx + 1}–{endIdx} of {totalRows}
                              </p>
                            </div>
                            {totalRows > PAGE_SIZE && (
                              <button
                                type="button"
                                onClick={() => setShowAllTableRows((prev) => !prev)}
                                className="fw-quiet px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                {showAllTableRows ? `Paginate (${PAGE_SIZE}/page)` : `Show All (${totalRows})`}
                              </button>
                            )}
                          </div>
                          <table className="min-w-full text-xs font-mono">
                            <thead>
                              <tr className="border-b border-[#e8e4f1] text-[#615d76]">
                                <th className="py-2 text-left">Mo</th>
                                <th className="py-2 text-right">Start</th>
                                <th className="py-2 text-right">Interest</th>
                                <th className="py-2 text-right">Deposit</th>
                                <th className="py-2 text-right">Balance</th>
                                <th className="py-2 text-right">Total Int</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f0ecf9]">
                              {visibleRows.map((row) => (
                                <tr key={row.month} className="hover:bg-[#fbf9ff]">
                                  <td className="py-1.5 text-left text-[#615d76]">{row.month}</td>
                                  <td className="py-1.5 text-right text-[#615d76]">{formatCurrency(row.startBalance)}</td>
                                  <td className="py-1.5 text-right text-[#15803d] font-bold">{formatCurrency(row.interestEarned)}</td>
                                  <td className="py-1.5 text-right text-[#615d76]">{formatCurrency(row.contribution)}</td>
                                  <td className="py-1.5 text-right text-[#222038] font-black">{formatCurrency(row.endBalance)}</td>
                                  <td className="py-1.5 text-right text-[#5b43a7]">{formatCurrency(row.cumulativeInterest)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!showAllTableRows && totalPages > 1 && (
                            <div className="mt-3 pt-2.5 border-t border-[#e8e4f1] flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => setTablePage(Math.max(0, currentPage - 1))}
                                disabled={currentPage === 0}
                                className="fw-quiet px-3 py-1 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                ← Previous
                              </button>
                              <span className="font-mono font-bold text-[#615d76]">
                                Page {currentPage + 1} of {totalPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setTablePage(Math.min(totalPages - 1, currentPage + 1))}
                                disabled={currentPage >= totalPages - 1}
                                className="fw-quiet px-3 py-1 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                Next →
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="fw-feedback fw-peach p-6 text-center space-y-2"
            >
              <span className="text-3xl block" aria-hidden="true">
                ⚠️
              </span>
              <p className="text-base font-bold text-[#7b402a]">Please correct the input errors above.</p>
              <p className="text-xs text-[#7b402a]/80">
                Ensure your rates, starting cash, and time length are valid numbers within supported bounds.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Collapsed Disclosures Footer */}
      <footer className="rounded-2xl border border-[#e8e4f1] bg-[#fbf9ff] px-4 py-2.5 text-[11px] text-[#615d76]">
        <details>
          <summary className="cursor-pointer font-bold text-[#4b4563] select-none flex items-center justify-between gap-2">
            <span>ⓘ Educational estimates only · View formulas &amp; assumptions</span>
          </summary>
          <ul className="list-disc pl-4 space-y-1 mt-2.5 pt-2.5 border-t border-[#e8e4f1]">
            <li>
              <strong className="text-[#222038]">Effective Annual Rate:</strong> Compounded monthly using{' '}
              <span className="font-mono font-bold">i = (1 + r)^(1/12) - 1</span>. End-of-month contributions accrue interest beginning the following month.
            </li>
            <li>
              <strong className="text-[#222038]">Exclusions:</strong> Excludes taxes, inflation, advisory fees, transaction fees, and expense ratios.
            </li>
            <li>
              <strong className="text-[#222038]">No Guarantee:</strong> Projections are educational only. Investment markets fluctuate, past performance is no guarantee of future returns, and principal losses can occur.
            </li>
          </ul>
        </details>
      </footer>
    </div>
  );
}

export default CalculatorView;

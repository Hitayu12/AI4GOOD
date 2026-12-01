import { describe, it, expect } from 'vitest';
import {
  calculateGrowth,
  calculateGoalTimeline,
  validateCalculatorInputs,
  roundToCents,
  BOUNDS,
  CalculatorInputs,
} from './calculatorMath';

describe('calculatorMath Engine', () => {
  describe('Reference Checks from Contract', () => {
    it('matches Reference Check 1: $1000 starting, $100/mo, 0% rate, 12 months', () => {
      const inputs: CalculatorInputs = {
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: 0,
        horizonMonths: 12,
        mode: 'savings',
      };

      const result = calculateGrowth(inputs);

      expect(result.finalBalance).toBe(2200.0);
      expect(result.totalContributions).toBe(1200.0);
      expect(result.totalGrowth).toBe(0.0);
      expect(result.formattedFinalBalance).toBe('$2,200.00');
      expect(result.formattedTotalContributions).toBe('$1,200.00');
      expect(result.formattedTotalGrowth).toBe('$0.00');
      expect(result.breakdown.length).toBe(12);
    });

    it('matches Reference Check 2: $1000 starting, no contributions, 12% effective annual, 12 months', () => {
      const inputs: CalculatorInputs = {
        startingAmount: 1000,
        monthlyContribution: 0,
        annualRatePercent: 12,
        horizonMonths: 12,
        mode: 'investment',
      };

      const result = calculateGrowth(inputs);

      // (1 + 0.12)^(1/12) compounded 12 times = exactly 1.12
      expect(result.finalBalance).toBe(1120.0);
      expect(result.totalContributions).toBe(0.0);
      expect(result.totalGrowth).toBe(120.0);
      expect(result.formattedFinalBalance).toBe('$1,120.00');
      expect(result.formattedTotalContributions).toBe('$0.00');
      expect(result.formattedTotalGrowth).toBe('$120.00');
    });
  });

  describe('Edge Cases', () => {
    it('handles zero horizon months correctly', () => {
      const result = calculateGrowth({
        startingAmount: 500,
        monthlyContribution: 50,
        annualRatePercent: 7,
        horizonMonths: 0,
        mode: 'savings',
      });

      expect(result.finalBalance).toBe(500.0);
      expect(result.totalContributions).toBe(0);
      expect(result.totalGrowth).toBe(0);
      expect(result.breakdown).toEqual([]);
    });

    it('handles zero starting amount with monthly contributions', () => {
      const result = calculateGrowth({
        startingAmount: 0,
        monthlyContribution: 200,
        annualRatePercent: 0,
        horizonMonths: 6,
        mode: 'savings',
      });

      expect(result.finalBalance).toBe(1200.0);
      expect(result.totalContributions).toBe(1200.0);
      expect(result.totalGrowth).toBe(0.0);
    });

    it('supports maximum allowed horizon of 600 months (50 years)', () => {
      const result = calculateGrowth({
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: 5,
        horizonMonths: 600,
        mode: 'savings',
      });

      expect(result.finalBalance).toBeGreaterThan(1000 + 600 * 100);
      expect(result.breakdown.length).toBe(600);
      expect(result.breakdown[599].month).toBe(600);
    });

    it('handles negative allowed investment return rates', () => {
      const result = calculateGrowth({
        startingAmount: 1000,
        monthlyContribution: 0,
        annualRatePercent: -10, // -10% annual loss
        horizonMonths: 12,
        mode: 'investment',
      });

      // After 12 months at -10% effective annual, balance should be exactly $900.00
      expect(result.finalBalance).toBe(900.0);
      expect(result.totalGrowth).toBe(-100.0);
      expect(result.totalContributions).toBe(0.0);
    });

    it('handles extreme negative investment rate bound (-99.99%)', () => {
      const result = calculateGrowth({
        startingAmount: 1000,
        monthlyContribution: 0,
        annualRatePercent: BOUNDS.MIN_INVESTMENT_RATE,
        horizonMonths: 12,
        mode: 'investment',
      });

      expect(result.finalBalance).toBe(0.1); // $1000 * (1 - 0.9999) = $0.10
      expect(result.totalGrowth).toBe(-999.9);
    });
  });

  describe('Input Validation & Boundary Rejection', () => {
    it('rejects negative savings-rate assumptions', () => {
      const validation = validateCalculatorInputs({
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: -1,
        horizonMonths: 12,
        mode: 'savings',
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors.annualRatePercent).toContain('nonnegative');
    });

    it('rejects investment rates that do not strictly exceed -100%', () => {
      const validationAt100 = validateCalculatorInputs({
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: -100,
        horizonMonths: 12,
        mode: 'investment',
      });
      expect(validationAt100.isValid).toBe(false);
      expect(validationAt100.errors.annualRatePercent).toContain('exceed -100%');

      const validationBeyond = validateCalculatorInputs({
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: -105,
        horizonMonths: 12,
        mode: 'investment',
      });
      expect(validationBeyond.isValid).toBe(false);
    });

    it('rejects nonfinite inputs (NaN and Infinity)', () => {
      const validation = validateCalculatorInputs({
        startingAmount: NaN,
        monthlyContribution: Infinity,
        annualRatePercent: 5,
        horizonMonths: 12,
        mode: 'savings',
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors.startingAmount).toContain('finite');
      expect(validation.errors.monthlyContribution).toContain('finite');
    });

    it('rejects fractional months for horizon', () => {
      const validation = validateCalculatorInputs({
        startingAmount: 1000,
        monthlyContribution: 100,
        annualRatePercent: 5,
        horizonMonths: 12.5,
        mode: 'savings',
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors.horizonMonths).toContain('whole months');
    });

    it('rejects values beyond maximum documented bounds', () => {
      const validation = validateCalculatorInputs({
        startingAmount: 2_000_000_000, // > 1B
        monthlyContribution: 2_000_000, // > 1M
        annualRatePercent: 150, // > 100%
        horizonMonths: 601, // > 600
        mode: 'savings',
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors.startingAmount).toBeDefined();
      expect(validation.errors.monthlyContribution).toBeDefined();
      expect(validation.errors.annualRatePercent).toBeDefined();
      expect(validation.errors.horizonMonths).toBeDefined();
    });
  });

  describe('Rounding Precision', () => {
    it('rounds half-up to exact cents', () => {
      expect(roundToCents(10.005)).toBe(10.01);
      expect(roundToCents(10.004)).toBe(10.0);
      expect(roundToCents(-10.005)).toBe(-10.01);
    });
  });

  describe('Goal Timeline Solver (including negative returns)', () => {
    it('projects faster timeline for positive return vs 0% cash', () => {
      const timeline = calculateGoalTimeline(1000, 100, 12, 2200);
      expect(timeline.isAchievable).toBe(true);
      expect(timeline.alreadyAchieved).toBe(false);
      // 0% cash takes 12 months; 12% reaches $2,200 faster
      expect(timeline.monthsNeeded).toBeLessThan(12);
      expect(timeline.monthsSavedVsCash).toBeGreaterThan(0);
    });

    it('projects accurate slower timeline for achievable goal at -10% return', () => {
      // $1,000 start, $200/mo, -10% annual rate, target $2,000
      // 0% cash would take 5 months; -10% takes 6 months
      const timeline = calculateGoalTimeline(1000, 200, -10, 2000);
      expect(timeline.isAchievable).toBe(true);
      expect(timeline.alreadyAchieved).toBe(false);
      expect(timeline.monthsNeeded).toBe(6);
      expect(timeline.yearsNeeded).toBe('0.5');
      expect(timeline.monthsSavedVsCash).toBe(-1);

      const atPrevMonth = calculateGrowth({
        startingAmount: 1000,
        monthlyContribution: 200,
        annualRatePercent: -10,
        horizonMonths: timeline.monthsNeeded - 1,
        mode: 'investment',
      });
      const atTargetMonth = calculateGrowth({
        startingAmount: 1000,
        monthlyContribution: 200,
        annualRatePercent: -10,
        horizonMonths: timeline.monthsNeeded,
        mode: 'investment',
      });
      expect(atPrevMonth.finalBalance).toBeLessThan(2000);
      expect(atTargetMonth.finalBalance).toBeGreaterThanOrEqual(2000);
    });

    it('returns unreachable when negative-return shrinkage equals or exceeds deposits', () => {
      // At -10%, $1,000 loses ~$8.74/mo; $5/mo deposit cannot overcome shrinkage
      const timeline = calculateGoalTimeline(1000, 5, -10, 2000);
      expect(timeline.isAchievable).toBe(false);
      expect(timeline.monthsNeeded).toBe(Infinity);
      expect(timeline.yearsNeeded).toBe('∞');
      expect(timeline.unreachableReason).toMatch(/shrinks|losses/i);

      const zeroContrib = calculateGoalTimeline(1000, 0, -10, 2000);
      expect(zeroContrib.isAchievable).toBe(false);
      expect(zeroContrib.monthsNeeded).toBe(Infinity);
    });

    it('returns unreachable when target exceeds negative-return steady-state ceiling', () => {
      // At -10% (i ≈ -0.0087416) and $50/mo, steady-state cap is ~$5,719.77 (< $10,000)
      const timeline = calculateGoalTimeline(1000, 50, -10, 10000);
      expect(timeline.isAchievable).toBe(false);
      expect(timeline.monthsNeeded).toBe(Infinity);
      expect(timeline.yearsNeeded).toBe('∞');
      expect(timeline.unreachableReason).toMatch(/cap/i);
    });
  });
});

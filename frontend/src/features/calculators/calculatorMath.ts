/**
 * Rutgers AI4Good 2026 — Savings & Investment Calculators Math Engine
 * Strictly follows docs/API_CONTRACT.md conventions:
 * - Effective Annual Rate: monthly i = (1 + r)^(1/12) - 1
 * - Balance recurrence: balance_next = balance * (1 + i) + monthly_contribution
 * - End-of-month contributions
 * - Documented bounds & half-up rounding to cents
 */

export type CalculatorMode = 'savings' | 'investment';

export interface CalculatorInputs {
  startingAmount: number;
  monthlyContribution: number;
  annualRatePercent: number; // e.g. 5.0 for 5%
  horizonMonths: number;     // whole integer 0-600
  mode: CalculatorMode;
}

export interface MonthBreakdown {
  month: number;
  startBalance: number;
  interestEarned: number;
  contribution: number;
  endBalance: number;
  cumulativeContributions: number;
  cumulativeInterest: number;
}

export interface CalculatorResult {
  startingAmount: number;
  monthlyContribution: number;
  annualRatePercent: number;
  horizonMonths: number;
  finalBalance: number;
  totalContributions: number;
  totalGrowth: number;
  breakdown: MonthBreakdown[];
  formattedFinalBalance: string;
  formattedTotalContributions: string;
  formattedTotalGrowth: string;
}

export interface ValidationErrors {
  startingAmount?: string;
  monthlyContribution?: string;
  annualRatePercent?: string;
  horizonMonths?: string;
}

export const BOUNDS = {
  MIN_STARTING_AMOUNT: 0,
  MAX_STARTING_AMOUNT: 1_000_000_000,
  MIN_MONTHLY_CONTRIBUTION: 0,
  MAX_MONTHLY_CONTRIBUTION: 1_000_000,
  MIN_HORIZON_MONTHS: 0,
  MAX_HORIZON_MONTHS: 600,
  MIN_SAVINGS_RATE: 0,
  MAX_SAVINGS_RATE: 100,
  MIN_INVESTMENT_RATE: -99.99,
  MAX_INVESTMENT_RATE: 100,
};

/**
 * Rounds a number half-up to two decimal places (cents).
 */
export function roundToCents(amount: number): number {
  const sign = amount < 0 ? -1 : 1;
  const abs = Math.abs(amount);
  return sign * (Math.round((abs + Number.EPSILON) * 100) / 100);
}

/**
 * Formats a numeric dollar amount to a two-decimal currency string ($1,234.56).
 */
export function formatCurrency(amount: number): string {
  const rounded = roundToCents(amount);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

/**
 * Validates user inputs against the shared contract bounds.
 */
export function validateCalculatorInputs(inputs: CalculatorInputs): {
  isValid: boolean;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};

  // Starting amount
  if (!Number.isFinite(inputs.startingAmount) || isNaN(inputs.startingAmount)) {
    errors.startingAmount = 'Starting amount must be a valid finite number.';
  } else if (inputs.startingAmount < BOUNDS.MIN_STARTING_AMOUNT) {
    errors.startingAmount = 'Starting amount cannot be negative.';
  } else if (inputs.startingAmount > BOUNDS.MAX_STARTING_AMOUNT) {
    errors.startingAmount = `Starting amount cannot exceed ${formatCurrency(BOUNDS.MAX_STARTING_AMOUNT)}.`;
  }

  // Monthly contribution
  if (!Number.isFinite(inputs.monthlyContribution) || isNaN(inputs.monthlyContribution)) {
    errors.monthlyContribution = 'Monthly contribution must be a valid finite number.';
  } else if (inputs.monthlyContribution < BOUNDS.MIN_MONTHLY_CONTRIBUTION) {
    errors.monthlyContribution = 'Monthly contribution cannot be negative.';
  } else if (inputs.monthlyContribution > BOUNDS.MAX_MONTHLY_CONTRIBUTION) {
    errors.monthlyContribution = `Monthly contribution cannot exceed ${formatCurrency(BOUNDS.MAX_MONTHLY_CONTRIBUTION)}.`;
  }

  // Horizon
  if (!Number.isFinite(inputs.horizonMonths) || isNaN(inputs.horizonMonths)) {
    errors.horizonMonths = 'Horizon must be a valid finite number.';
  } else if (!Number.isInteger(inputs.horizonMonths)) {
    errors.horizonMonths = 'Horizon must be whole months.';
  } else if (inputs.horizonMonths < BOUNDS.MIN_HORIZON_MONTHS) {
    errors.horizonMonths = 'Horizon cannot be negative.';
  } else if (inputs.horizonMonths > BOUNDS.MAX_HORIZON_MONTHS) {
    errors.horizonMonths = `Horizon cannot exceed ${BOUNDS.MAX_HORIZON_MONTHS} months (50 years).`;
  }

  // Annual rate percent
  if (!Number.isFinite(inputs.annualRatePercent) || isNaN(inputs.annualRatePercent)) {
    errors.annualRatePercent = 'Annual rate must be a valid finite number.';
  } else if (inputs.mode === 'savings') {
    if (inputs.annualRatePercent < BOUNDS.MIN_SAVINGS_RATE) {
      errors.annualRatePercent = 'Savings interest rate assumptions must be nonnegative.';
    } else if (inputs.annualRatePercent > BOUNDS.MAX_SAVINGS_RATE) {
      errors.annualRatePercent = `Savings interest rate cannot exceed ${BOUNDS.MAX_SAVINGS_RATE}%.`;
    }
  } else {
    // Investment mode: allowed negative down to -99.99% (> -100%)
    if (inputs.annualRatePercent < BOUNDS.MIN_INVESTMENT_RATE) {
      errors.annualRatePercent = `Investment return rate must exceed -100% (minimum is ${BOUNDS.MIN_INVESTMENT_RATE}%).`;
    } else if (inputs.annualRatePercent > BOUNDS.MAX_INVESTMENT_RATE) {
      errors.annualRatePercent = `Investment return rate cannot exceed ${BOUNDS.MAX_INVESTMENT_RATE}%.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Calculates compound growth with effective annual rate and end-of-month contributions.
 */
export function calculateGrowth(inputs: CalculatorInputs): CalculatorResult {
  const validation = validateCalculatorInputs(inputs);
  if (!validation.isValid) {
    const firstError = Object.values(validation.errors)[0];
    throw new Error(`Invalid calculator inputs: ${firstError}`);
  }

  const { startingAmount, monthlyContribution, annualRatePercent, horizonMonths } = inputs;

  // Zero horizon edge case
  if (horizonMonths === 0) {
    const finalBal = roundToCents(startingAmount);
    return {
      startingAmount,
      monthlyContribution,
      annualRatePercent,
      horizonMonths,
      finalBalance: finalBal,
      totalContributions: 0,
      totalGrowth: 0,
      breakdown: [],
      formattedFinalBalance: formatCurrency(finalBal),
      formattedTotalContributions: formatCurrency(0),
      formattedTotalGrowth: formatCurrency(0),
    };
  }

  // Effective annual rate conversion:
  // r = annualRatePercent / 100
  // monthly i = (1 + r)^(1/12) - 1
  const r = annualRatePercent / 100;
  const monthlyRate = r === 0 ? 0 : Math.pow(1 + r, 1 / 12) - 1;

  let currentBalance = startingAmount;
  let cumulativeContributions = 0;
  let cumulativeInterest = 0;
  const breakdown: MonthBreakdown[] = [];

  for (let m = 1; m <= horizonMonths; m++) {
    const startBal = currentBalance;
    // Interest earned on previous balance during month m
    const interest = startBal * monthlyRate;
    // End-of-month contribution
    const contribution = monthlyContribution;
    const endBal = startBal + interest + contribution;

    cumulativeContributions += contribution;
    cumulativeInterest += interest;
    currentBalance = endBal;

    breakdown.push({
      month: m,
      startBalance: roundToCents(startBal),
      interestEarned: roundToCents(interest),
      contribution: roundToCents(contribution),
      endBalance: roundToCents(endBal),
      cumulativeContributions: roundToCents(cumulativeContributions),
      cumulativeInterest: roundToCents(cumulativeInterest),
    });
  }

  const roundedFinalBalance = roundToCents(currentBalance);
  const roundedTotalContributions = roundToCents(cumulativeContributions);
  // Growth is final balance minus starting amount minus new contributions
  const roundedGrowth = roundToCents(roundedFinalBalance - startingAmount - roundedTotalContributions);

  return {
    startingAmount,
    monthlyContribution,
    annualRatePercent,
    horizonMonths,
    finalBalance: roundedFinalBalance,
    totalContributions: roundedTotalContributions,
    totalGrowth: roundedGrowth,
    breakdown,
    formattedFinalBalance: formatCurrency(roundedFinalBalance),
    formattedTotalContributions: formatCurrency(roundedTotalContributions),
    formattedTotalGrowth: formatCurrency(roundedGrowth),
  };
}

export interface ThreeWayComparison {
  bankFinalBalance: number;
  hysaFinalBalance: number;
  etfFinalBalance: number;
  formattedBankFinalBalance: string;
  formattedHysaFinalBalance: string;
  formattedEtfFinalBalance: string;
  moneyLeftOnTableHysa: number;
  formattedMoneyLeftOnTableHysa: string;
  moneyLeftOnTableEtf: number;
  formattedMoneyLeftOnTableEtf: string;
}

export function calculateThreeWayComparison(
  startingAmount: number,
  monthlyContribution: number,
  horizonMonths: number
): ThreeWayComparison {
  const bank = calculateGrowth({
    startingAmount,
    monthlyContribution,
    annualRatePercent: 0.01,
    horizonMonths,
    mode: 'savings',
  });

  const hysa = calculateGrowth({
    startingAmount,
    monthlyContribution,
    annualRatePercent: 4.5,
    horizonMonths,
    mode: 'savings',
  });

  const etf = calculateGrowth({
    startingAmount,
    monthlyContribution,
    annualRatePercent: 8.5,
    horizonMonths,
    mode: 'investment',
  });

  const diffHysa = roundToCents(Math.max(0, hysa.finalBalance - bank.finalBalance));
  const diffEtf = roundToCents(Math.max(0, etf.finalBalance - bank.finalBalance));

  return {
    bankFinalBalance: bank.finalBalance,
    hysaFinalBalance: hysa.finalBalance,
    etfFinalBalance: etf.finalBalance,
    formattedBankFinalBalance: bank.formattedFinalBalance,
    formattedHysaFinalBalance: hysa.formattedFinalBalance,
    formattedEtfFinalBalance: etf.formattedFinalBalance,
    moneyLeftOnTableHysa: diffHysa,
    formattedMoneyLeftOnTableHysa: formatCurrency(diffHysa),
    moneyLeftOnTableEtf: diffEtf,
    formattedMoneyLeftOnTableEtf: formatCurrency(diffEtf),
  };
}

export interface GoalTimelineResult {
  monthsNeeded: number;
  yearsNeeded: string;
  alreadyAchieved: boolean;
  monthsSavedVsCash: number;
  isAchievable: boolean;
  unreachableReason?: string;
}

export function calculateGoalTimeline(
  startingAmount: number,
  monthlyContribution: number,
  annualRatePercent: number,
  targetGoal: number
): GoalTimelineResult {
  if (startingAmount >= targetGoal) {
    return {
      monthsNeeded: 0,
      yearsNeeded: '0.0',
      alreadyAchieved: true,
      monthsSavedVsCash: 0,
      isAchievable: true,
    };
  }

  const r = annualRatePercent / 100;
  if (r <= -1) {
    return {
      monthsNeeded: Infinity,
      yearsNeeded: '∞',
      alreadyAchieved: false,
      monthsSavedVsCash: 0,
      isAchievable: false,
      unreachableReason: 'Return rate of -100% or lower wipes out balances before reaching your goal.',
    };
  }

  // Cash 0% baseline
  const cashNeeded = monthlyContribution > 0
    ? Math.ceil((targetGoal - startingAmount) / monthlyContribution)
    : Infinity;

  if (r === 0) {
    if (monthlyContribution <= 0) {
      return {
        monthsNeeded: Infinity,
        yearsNeeded: '∞',
        alreadyAchieved: false,
        monthsSavedVsCash: 0,
        isAchievable: false,
        unreachableReason: 'Add a monthly deposit or positive return rate to reach your goal.',
      };
    }
    return {
      monthsNeeded: cashNeeded,
      yearsNeeded: (cashNeeded / 12).toFixed(1),
      alreadyAchieved: false,
      monthsSavedVsCash: 0,
      isAchievable: true,
    };
  }

  const i = Math.pow(1 + r, 1 / 12) - 1;
  const numerator = targetGoal * i + monthlyContribution;
  const denominator = startingAmount * i + monthlyContribution;

  if (r < 0) {
    // At a negative return (i < 0), monthly shrinkage is startingAmount * |i|.
    // If deposits do not exceed initial monthly shrinkage, the balance shrinks away from targetGoal.
    if (denominator <= 0) {
      return {
        monthsNeeded: Infinity,
        yearsNeeded: '∞',
        alreadyAchieved: false,
        monthsSavedVsCash: 0,
        isAchievable: false,
        unreachableReason:
          'At this negative return, monthly losses equal or exceed your deposits so your balance shrinks instead of reaching your goal.',
      };
    }

    // Even when growing initially, negative-rate recurrence caps asymptotically at monthlyContribution / |i|.
    if (numerator <= 0) {
      const steadyStateCap = formatCurrency(monthlyContribution / Math.abs(i));
      return {
        monthsNeeded: Infinity,
        yearsNeeded: '∞',
        alreadyAchieved: false,
        monthsSavedVsCash: 0,
        isAchievable: false,
        unreachableReason: `At ${annualRatePercent}% annual return, losses cap your balance around ${steadyStateCap} — below your ${formatCurrency(targetGoal)} goal.`,
      };
    }

    const rawMonths = Math.log(numerator / denominator) / Math.log(1 + i);
    const monthsNeeded = Math.ceil(rawMonths);
    const monthsSaved = Number.isFinite(cashNeeded) ? cashNeeded - monthsNeeded : 0;

    return {
      monthsNeeded,
      yearsNeeded: (monthsNeeded / 12).toFixed(1),
      alreadyAchieved: false,
      monthsSavedVsCash: monthsSaved,
      isAchievable: true,
    };
  }

  if (denominator <= 0 || numerator <= denominator) {
    return {
      monthsNeeded: cashNeeded,
      yearsNeeded: Number.isFinite(cashNeeded) ? (cashNeeded / 12).toFixed(1) : '∞',
      alreadyAchieved: false,
      monthsSavedVsCash: 0,
      isAchievable: Number.isFinite(cashNeeded),
      unreachableReason: Number.isFinite(cashNeeded)
        ? undefined
        : 'Add a monthly deposit or starting cash to reach your goal.',
    };
  }

  const rawMonths = Math.log(numerator / denominator) / Math.log(1 + i);
  const monthsNeeded = Math.ceil(rawMonths);
  const monthsSaved = Number.isFinite(cashNeeded) ? Math.max(0, cashNeeded - monthsNeeded) : 0;

  return {
    monthsNeeded,
    yearsNeeded: (monthsNeeded / 12).toFixed(1),
    alreadyAchieved: false,
    monthsSavedVsCash: monthsSaved,
    isAchievable: true,
  };
}

export function calculateCompoundingTippingPoint(result: CalculatorResult): {
  tippingPointMonth: number | null;
  ruleOf72Years: string | null;
} {
  const crossover = result.breakdown.find((m) => m.interestEarned >= m.contribution && m.contribution > 0);
  const ruleOf72 = result.annualRatePercent > 0
    ? (72 / result.annualRatePercent).toFixed(1)
    : null;

  return {
    tippingPointMonth: crossover ? crossover.month : null,
    ruleOf72Years: ruleOf72,
  };
}

export function adjustForInflation(
  nominalAmount: number,
  horizonMonths: number,
  inflationRatePercent: number = 3.0
): {
  realPurchasingPower: number;
  formattedRealPurchasingPower: string;
  purchasingPowerLoss: number;
  formattedPurchasingPowerLoss: string;
} {
  const discountFactor = Math.pow(1 + inflationRatePercent / 100, horizonMonths / 12);
  const realAmount = roundToCents(nominalAmount / discountFactor);
  const loss = roundToCents(nominalAmount - realAmount);

  return {
    realPurchasingPower: realAmount,
    formattedRealPurchasingPower: formatCurrency(realAmount),
    purchasingPowerLoss: loss,
    formattedPurchasingPowerLoss: formatCurrency(loss),
  };
}

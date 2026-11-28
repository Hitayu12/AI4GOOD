import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ApiClient, defaultApiClient } from '../../api/client';
import { Lesson, LessonSummary, ProgressItem, Quiz, QuizAttemptRequest, QuizAttemptResponse } from '../../api/types';
import { LESSONS, LESSON_SUMMARIES } from './content/lessonDefinitions';
import { QUIZZES } from './content/quizDefinitions';
import { SERVER_ANSWER_KEYS, QuizScoringData } from './content/serverAnswerKeys';
import { evaluateQuizAttempt } from './quizScoring';
import { TabOverviewModal } from '../../components/common/TabOverviewModal';
import { questTracker } from '../gamification/questTrackerService';
import { soundFx } from '../gamification/soundFxService';
import { triggerConfetti } from '../../components/common/CelebrationConfetti';
import { loadAuraState, syncLearningAwards } from '../aura/auraService';
import { isRecord, readPractice, useStoredPractice } from '../practiceStorage';
import { Tuck } from '../home/Tuck';
import paydayCover from '../home/payday-cover.jpg';
import '../home/campaign.css';

export interface LearningViewProps {
  apiClient?: ApiClient;
  useInternalScoring?: boolean;
  initialTopicId?: string | null;
  storageScope?: string;
  quizzes?: Record<string, Quiz>;
  serverAnswerKeys?: Record<string, QuizScoringData>;
  onProgressUpdate?: (progress: Record<string, ProgressItem>) => void;
}

interface MicroCard {
  id: string;
  icon: string;
  title: string;
  badge: string;
  tone: 'lavender' | 'mint' | 'peach' | 'lime';
  body: string;
  takeaway: string;
  tuckSays: string;
  quickCheck: {
    prompt: string;
    options: [string, string];
    correctIndex: 0 | 1;
    rightFeedback: string;
    wrongFeedback: string;
  };
}

const FW_BUTTON = 'fw-button cursor-pointer select-none';
const FW_QUIET = 'fw-quiet cursor-pointer select-none';

function normalizeTopicId(topicId: string): string {
  if (topicId === 'stocks-basics') return 'stock-basics';
  if (topicId === 'options-basics') return 'options-intro';
  return topicId;
}

const TOPIC_VISUALS: Record<string, { icon: string; tone: string }> = {
  'cd-basics': { icon: '🔒', tone: 'fw-lavender' },
  'hysa-basics': { icon: '⚡', tone: 'fw-mint' },
  'stock-basics': { icon: '📈', tone: 'fw-peach' },
  'stocks-basics': { icon: '📈', tone: 'fw-peach' },
  'etf-basics': { icon: '🧺', tone: 'fw-lavender' },
  'options-intro': { icon: '⏳', tone: 'fw-peach' },
  'options-basics': { icon: '⏳', tone: 'fw-peach' },
};

const GIRL_MISSIONS: Record<string, { title: string; challenge: string }> = {
  'cd-basics': {
    title: "Maya's Tuition Mission",
    challenge:
      "I saved $1,000 for fall tuition in 12 months! Can I lock in a higher guaranteed rate without risking my money?",
  },
  'hysa-basics': {
    title: "Maya's Emergency Stash",
    challenge:
      'My old bank pays literally $0.01 in interest. Where can I park rainy-day cash so it grows AND stays reachable 24/7?',
  },
  'stock-basics': {
    title: "Maya's First Stock",
    challenge:
      'Everyone talks about buying shares of companies they love. What do I actually own — and how can I manage the risk?',
  },
  'etf-basics': {
    title: "Maya's One-Click Basket",
    challenge:
      'Picking one winning stock feels super stressful! How do I own 500 top companies in one trade with tiny fees?',
  },
  'options-intro': {
    title: "Maya's Safety Check",
    challenge:
      'I keep seeing hype about options online. Why are derivatives so risky, and why does FutureWorth keep them educational-only?',
  },
};

const TOPIC_MICRO_CARDS: Record<string, MicroCard[]> = {
  'cd-basics': [
    {
      id: 'cd-1',
      icon: '🔒',
      title: 'The Money Time Capsule',
      badge: 'Core Idea',
      tone: 'lavender',
      body: 'A Certificate of Deposit (CD) locks a set chunk of money for a fixed term (like 12 months). In return, the bank guarantees your interest rate from day one!',
      takeaway: 'Fixed timer + locked APY = zero rate surprises.',
      tuckSays: 'Tuck says: Think of a CD like a time capsule for your money! 🐕🔒',
      quickCheck: {
        prompt: 'Quick Check: Can the bank slash your CD rate halfway through your term?',
        options: ['Nope — your APY stays locked!', 'Yes, it changes every week'],
        correctIndex: 0,
        rightFeedback: 'Spot on! Once you open a CD, that rate is locked in.',
        wrongFeedback: 'Not quite! Unlike regular savings, a CD locks your rate on day one.',
      },
    },
    {
      id: 'cd-2',
      icon: '📈',
      title: 'Lump Sum, Steady Growth',
      badge: 'How It Works',
      tone: 'mint',
      body: 'You put one lump sum in upfront and let interest compound automatically. When the timer finishes, you get all your cash back plus the guaranteed profit!',
      takeaway: '$1,000 at 5% APY for 1 year turns into $1,050 safely.',
      tuckSays: 'Tuck says: Drop it in once, then let compound interest do the heavy lifting! 🐾✨',
      quickCheck: {
        prompt: 'Quick Check: Can you keep adding random $25 deposits to an existing CD?',
        options: ['Yes, anytime like checking', 'Usually no — it is one lump sum'],
        correctIndex: 1,
        rightFeedback: 'You got it! Standard CDs start with one lump-sum deposit.',
        wrongFeedback: 'Close! Most CDs only accept one initial deposit when you open them.',
      },
    },
    {
      id: 'cd-3',
      icon: '⚠️',
      title: 'Watch the Early Break Fee',
      badge: 'Big Catch',
      tone: 'peach',
      body: 'Pulling cash out before maturity triggers an Early Withdrawal Penalty (often 90–180 days of interest). Break it super early and it can even nibble at your original cash!',
      takeaway: 'Never lock emergency funds inside a CD.',
      tuckSays: 'Tuck says: Keep rainy-day cash outside your CD so you never pay a break penalty! 🛡️',
      quickCheck: {
        prompt: 'Quick Check: Should your 2 AM emergency car-repair cash go in a 2-year CD?',
        options: ['No — keep emergency cash liquid!', 'Yes — lock it up tight'],
        correctIndex: 0,
        rightFeedback: 'Smart! Emergency cash needs instant access with zero penalties.',
        wrongFeedback: 'Careful! An emergency could force you to break the CD and pay a penalty.',
      },
    },
    {
      id: 'cd-4',
      icon: '🛡️',
      title: 'FDIC Shield & CD Ladders',
      badge: 'Pro Move',
      tone: 'lime',
      body: 'FDIC/NCUA insurance protects deposits up to $250,000 per bank. Pro trick: split money into a "CD ladder" (6, 12, 18 mo) so cash unlocks every few months!',
      takeaway: '$250k government shield + staggered maturity dates = pro saver.',
      tuckSays: 'Tuck says: A CD ladder gives you locked yields AND regular cash unlocks! 🪜💎',
      quickCheck: {
        prompt: 'Quick Check: How much does standard FDIC coverage protect per depositor?',
        options: ['Up to $25,000', 'Up to $250,000'],
        correctIndex: 1,
        rightFeedback: 'Nailed it! $250,000 per depositor, per insured bank.',
        wrongFeedback: 'Check again — standard FDIC protection goes all the way up to $250,000!',
      },
    },
  ],
  'hysa-basics': [
    {
      id: 'hysa-1',
      icon: '⚡',
      title: 'Savings on Turbo Mode',
      badge: 'Core Idea',
      tone: 'mint',
      body: 'A High-Yield Savings Account (HYSA) works just like regular savings, except it pays 10x–40x more! Old branch banks pay ~0.01%, while HYSAs often pay ~4%+ APY.',
      takeaway: 'Same safe savings, way bigger interest payouts.',
      tuckSays: 'Tuck says: Stop settling for 0.01% pennies when your cash can earn real dollars! 💸',
      quickCheck: {
        prompt: 'Quick Check: Why do people pick an HYSA over a 0.01% checking/savings account?',
        options: ['Way higher interest on safe cash', 'Because it buys meme stocks'],
        correctIndex: 0,
        rightFeedback: 'Yes! You earn substantially higher APY on federally insured cash.',
        wrongFeedback: 'Nope! An HYSA holds cash safely just like a bank account, just at a higher APY.',
      },
    },
    {
      id: 'hysa-2',
      icon: '📱',
      title: 'Why Online Banks Pay More',
      badge: 'Behind the Scenes',
      tone: 'lavender',
      body: 'Online banks skip expensive marble lobbies and thousands of retail branches. They pass those saved overhead costs straight to you as higher interest!',
      takeaway: 'Lower bank overhead = bigger APY for you.',
      tuckSays: 'Tuck says: Fewer marble lobbies for the bank means more cash for your goals! 🏦➡️📱',
      quickCheck: {
        prompt: 'Quick Check: How can digital banks afford higher APYs?',
        options: ['They skip physical branch overhead', 'They skip FDIC insurance'],
        correctIndex: 0,
        rightFeedback: 'Right! Lower building & staffing overhead goes straight into your APY.',
        wrongFeedback: 'Actually, real HYSAs ARE FDIC insured — they save money by being online!',
      },
    },
    {
      id: 'hysa-3',
      icon: '💧',
      title: '24/7 Access & Variable Rates',
      badge: 'Flexibility',
      tone: 'peach',
      body: 'Deposit or withdraw cash anytime with zero lock-up penalties! Just know HYSA rates are variable — they rise or fall when the Federal Reserve shifts interest rates.',
      takeaway: 'Total liquidity anytime, with rates that float with the Fed.',
      tuckSays: 'Tuck says: Need cash fast at 2 AM? An HYSA lets you pull it without break fees! 💧',
      quickCheck: {
        prompt: 'Quick Check: Are HYSA interest rates locked forever like a CD?',
        options: ['Yes, locked for 5 years', 'No — HYSA rates are variable'],
        correctIndex: 1,
        rightFeedback: 'Correct! HYSA yields adjust when the Fed moves benchmark rates.',
        wrongFeedback: 'Watch out! CDs lock rates; HYSA rates are variable and float over time.',
      },
    },
    {
      id: 'hysa-4',
      icon: '🛡️',
      title: 'Your Emergency Shield',
      badge: 'Smart Strategy',
      tone: 'lime',
      body: 'HYSAs carry $250,000 FDIC/NCUA insurance — making them ideal for 3–6 months of emergency expenses. Just watch inflation: if prices rise faster than your APY, buying power slips.',
      takeaway: '#1 home for emergency cash and 1–2 year goals.',
      tuckSays: 'Tuck says: Build your liquid FDIC-safe cushion before chasing big stock bets! 🛡️🏆',
      quickCheck: {
        prompt: 'Quick Check: If inflation is 6% and your HYSA pays 4%, what happens to buying power?',
        options: ['Real buying power shrinks slightly', 'Buying power doubles automatically'],
        correctIndex: 0,
        rightFeedback: 'Sharp math! When inflation beats APY, real return is negative.',
        wrongFeedback: 'Not quite — if prices climb 6% while cash grows 4%, buying power falls behind.',
      },
    },
  ],
  'stock-basics': [
    {
      id: 'stk-1',
      icon: '🏢',
      title: 'Own a Slice of a Business',
      badge: 'Core Idea',
      tone: 'lavender',
      body: 'Buying a share of stock makes you a fractional co-owner of a real company! You gain a claim on the business’s assets and future profits.',
      takeaway: '1 share = real partial ownership in a corporation.',
      tuckSays: 'Tuck says: A stock is a real slice of a business — not a lottery ticket! 🍕🏢',
      quickCheck: {
        prompt: 'Quick Check: What do you actually own when you buy common stock?',
        options: ['A guaranteed government bond', 'Fractional ownership in the company'],
        correctIndex: 1,
        rightFeedback: 'Exactly! You become a shareholder and co-owner.',
        wrongFeedback: 'Try again — bonds are loans, while stocks are ownership equity!',
      },
    },
    {
      id: 'stk-2',
      icon: '💵',
      title: 'Two Ways Stocks Pay',
      badge: 'Returns',
      tone: 'mint',
      body: 'Shareholders earn through Capital Appreciation (selling higher than you bought) and Dividends (cash profit checks mature companies send to owners).',
      takeaway: 'Rising share prices + cash dividends = total return.',
      tuckSays: 'Tuck says: Earn when the company grows AND when it shares cash dividends! 💰📈',
      quickCheck: {
        prompt: 'Quick Check: What do we call cash payouts a profitable company sends shareholders?',
        options: ['Dividends', 'Early withdrawal penalties'],
        correctIndex: 0,
        rightFeedback: 'Bingo! Dividends share company profits directly with owners.',
        wrongFeedback: 'Nope — cash profit distributions to shareholders are called dividends!',
      },
    },
    {
      id: 'stk-3',
      icon: '🎢',
      title: 'Price Swings & Single-Stock Risk',
      badge: 'Risk Check',
      tone: 'peach',
      body: 'Stock prices move every second with supply and demand. Putting everything into ONE company is risky — if that business flops, shareholders can lose up to 100%!',
      takeaway: 'Invest for 5+ year horizons and diversify across companies.',
      tuckSays: 'Tuck says: Don’t put next month’s rent in stocks — short-term swings can be wild! 🎢',
      quickCheck: {
        prompt: 'Quick Check: Who sets stock prices on exchanges like the NYSE?',
        options: ['Buyers and sellers (supply & demand)', 'A fixed government price list'],
        correctIndex: 0,
        rightFeedback: 'Right! Continuous buyer and seller demand discovers the price.',
        wrongFeedback: 'Not quite — market supply and demand move share prices every second.',
      },
    },
    {
      id: 'stk-4',
      icon: '🛡️',
      title: 'SIPC vs. FDIC Safety',
      badge: 'Protection Rule',
      tone: 'lime',
      body: 'FDIC insures bank cash. SIPC ($500k) protects your brokerage account if the broker goes bust — it NEVER reimburses you if a stock drops in value!',
      takeaway: 'SIPC protects custody, not stock prices.',
      tuckSays: 'Tuck says: Practice cash-only, zero-margin trades in our Trade Lab first! 🎮✨',
      quickCheck: {
        prompt: 'Quick Check: Does SIPC pay you back if your stock drops 25%?',
        options: ['Yes, full refund', 'No — SIPC only covers broker failure'],
        correctIndex: 1,
        rightFeedback: 'Crucial distinction mastered! Market price risk is always yours.',
        wrongFeedback: 'Careful! SIPC only protects your shares if the brokerage firm itself fails.',
      },
    },
  ],
  'etf-basics': [
    {
      id: 'etf-1',
      icon: '🧺',
      title: 'The 500-Company Basket',
      badge: 'Core Idea',
      tone: 'lavender',
      body: 'An ETF bundles hundreds of stocks or bonds into a single share you can buy anytime. One share of an S&P 500 ETF spreads your money across 500 top US firms!',
      takeaway: '1 trade = instant basket of hundreds of companies.',
      tuckSays: 'Tuck says: Don’t hunt for one needle — own the whole haystack with an ETF! 🧺✨',
      quickCheck: {
        prompt: 'Quick Check: What does buying 1 share of an S&P 500 ETF give you?',
        options: ['Exposure to 500 top companies at once', 'A locked 12-month bank CD'],
        correctIndex: 0,
        rightFeedback: 'Boom! Instant diversification in a single share.',
        wrongFeedback: 'Not quite — an ETF holds an entire basket of stocks or assets.',
      },
    },
    {
      id: 'etf-2',
      icon: '🛡️',
      title: 'Built-In Crash Cushion',
      badge: 'Diversification',
      tone: 'mint',
      body: 'If one company in a 500-stock ETF goes bankrupt, the other 499 companies absorb the shock. Broad diversification crushes single-company disaster risk!',
      takeaway: 'One bad company can’t wreck a diversified index.',
      tuckSays: 'Tuck says: One rotten apple won’t spoil a 500-stock basket! 🍎🛡️',
      quickCheck: {
        prompt: 'Quick Check: Does an S&P 500 ETF guarantee you can NEVER lose money?',
        options: ['No — broad market dips still affect it', 'Yes, it turns stocks into FDIC cash'],
        correctIndex: 0,
        rightFeedback: 'Smart! It removes single-company risk, though market swings still happen.',
        wrongFeedback: 'Watch out — ETFs still rise and fall with the overall stock market.',
      },
    },
    {
      id: 'etf-3',
      icon: '⚡',
      title: 'ETFs vs. Mutual Funds',
      badge: 'Trading Style',
      tone: 'peach',
      body: 'Traditional mutual funds only price once a day after 4 PM and often demand $1,000+ minimums. ETFs trade live all day on exchanges — starting at just 1 share!',
      takeaway: 'Live intraday trading + low entry cost.',
      tuckSays: 'Tuck says: ETFs trade live while the market is open, just like regular stocks! ⚡📊',
      quickCheck: {
        prompt: 'Quick Check: When do ETFs execute trades compared to traditional mutual funds?',
        options: ['Intraday while markets are open', 'Only once a month on Fridays'],
        correctIndex: 0,
        rightFeedback: 'Yes! Real-time pricing whenever exchanges are open.',
        wrongFeedback: 'Actually, ETFs trade continuously intraday — mutual funds price once after close.',
      },
    },
    {
      id: 'etf-4',
      icon: '🏷️',
      title: 'Ultra-Tiny Expense Ratios',
      badge: 'Keep Your Gains',
      tone: 'lime',
      body: 'Every fund has an annual "expense ratio" fee quietly deducted from the fund. Top index ETFs charge as little as 0.03% — just $3 a year on $10,000!',
      takeaway: '0.03% fees keep more compounding money in YOUR account.',
      tuckSays: 'Tuck says: Paying 30¢ per $1,000 is a superpower for long-term wealth! 🏷️💎',
      quickCheck: {
        prompt: 'Quick Check: How do you pay an ETF’s expense ratio?',
        options: ['Deducted automatically from fund value', 'Billed by paper mail every month'],
        correctIndex: 0,
        rightFeedback: 'Exact match! It’s baked quietly into the fund’s net asset value.',
        wrongFeedback: 'No paper bills! The tiny fee is deducted automatically inside the fund.',
      },
    },
  ],
  'options-intro': [
    {
      id: 'opt-1',
      icon: '🚨',
      title: 'Educational Sandbox Only',
      badge: 'Safety First',
      tone: 'peach',
      body: 'Important: this module is purely educational! Because options carry high leverage and fast total-loss risk, options trading is NOT enabled in our MVP trading lab.',
      takeaway: 'Learn how contracts work here — practice cash stocks & ETFs to trade.',
      tuckSays: 'Tuck says: Smart investors learn the risks BEFORE ever touching leverage! 🎓🛑',
      quickCheck: {
        prompt: 'Quick Check: Can you execute real or paper options orders in our MVP engine?',
        options: ['No — MVP is strictly cash stocks & ETFs', 'Yes, with 10x borrowed money'],
        correctIndex: 0,
        rightFeedback: 'Right! Our simulator focuses safely on long-only stocks and ETFs.',
        wrongFeedback: 'Check the notice! Options are educational-only and excluded from MVP trading.',
      },
    },
    {
      id: 'opt-2',
      icon: '📜',
      title: 'Calls vs. Puts (100 Shares)',
      badge: 'Mechanics',
      tone: 'lavender',
      body: 'One equity option covers 100 shares at a locked "strike price." A Call gives the right (not obligation) to BUY; a Put gives the right to SELL (often used as insurance).',
      takeaway: 'Call = right to buy; Put = right to sell. 1 contract = 100 shares.',
      tuckSays: 'Tuck says: Think "Call UP" to buy shares, and "Put DOWN" to sell or hedge! 📜↕️',
      quickCheck: {
        prompt: 'Quick Check: Does buying a Call option FORCE you to buy 100 shares?',
        options: ['No — it is a right, not an obligation', 'Yes, you must buy even at a loss'],
        correctIndex: 0,
        rightFeedback: 'You got it! Buyers hold the choice, never an obligation.',
        wrongFeedback: 'Careful! That’s why they’re called "options" — buyers have the right, not duty.',
      },
    },
    {
      id: 'opt-3',
      icon: '⏳',
      title: 'Premium & Time Decay (Theta)',
      badge: 'Ticking Clock',
      tone: 'peach',
      body: 'You pay an upfront cash "Premium" to buy a contract — that’s your maximum loss. Unlike stocks, options expire! "Theta" (time decay) drains contract value every day.',
      takeaway: 'Every day toward expiration eats away an option’s value.',
      tuckSays: 'Tuck says: Stocks can sit forever, but options melt like ice cubes with a deadline! 🧊⏳',
      quickCheck: {
        prompt: 'Quick Check: What does Time Decay (Theta) do as expiration gets closer?',
        options: ['Erodes the option’s value daily', 'Doubles your dividend yield'],
        correctIndex: 0,
        rightFeedback: 'Spot on! Time decay steadily eats extrinsic contract value.',
        wrongFeedback: 'Not quite — Theta is the daily drop in value as expiration approaches.',
      },
    },
    {
      id: 'opt-4',
      icon: '🛡️',
      title: 'Why Steady Wealth Wins',
      badge: 'Bottom Line',
      tone: 'mint',
      body: 'If the stock doesn’t move far enough before expiration, an option expires at $0 (100% loss of premium). HYSAs, CDs, and broad ETFs offer far steadier compounding!',
      takeaway: 'Master savings + index ETFs before ever touching derivatives.',
      tuckSays: 'Tuck says: Steady ETFs + emergency cash win the long game without expiration stress! 🏆',
      quickCheck: {
        prompt: 'Quick Check: What is the max loss when buying a standard Call or Put option?',
        options: ['100% of the upfront premium paid', 'Zero — SIPC covers options bets'],
        correctIndex: 0,
        rightFeedback: 'Correct! Your risk is capped at the premium, but losing 100% is common.',
        wrongFeedback: 'Careful! SIPC never covers trading losses — buyers can lose 100% of the premium.',
      },
    },
  ],
};

const QUIZ_HINTS: Record<string, string> = {
  q1: 'Hint: A CD involves leaving a fixed sum deposited with a bank for a set term in return for guaranteed interest.',
  q2: 'Hint: Standard FDIC and NCUA coverage protects consumer deposits up to a $250,000 limit per depositor.',
  q3: 'Hint: Banks deter savers from pulling money before maturity by imposing an early withdrawal penalty.',
  q4: 'Hint: If interest rates across the economy rise while your money is locked in at an older lower rate, you experience opportunity cost.',
  'q-hysa-1': 'Hint: HYSAs offer high yields with complete liquidity to deposit and withdraw money at any time.',
  'q-hysa-2': 'Hint: Online banks avoid the heavy costs of physical retail branches and pass the savings to consumers.',
  'q-hysa-3': 'Hint: HYSA rates are variable—they adjust dynamically when the Federal Reserve shifts benchmark rates.',
  'q-hysa-4': 'Hint: Emergency money needs to be available on short notice without penalties, making liquid HYSAs ideal.',
  'q-stock-1': 'Hint: Common stock grants actual fractional ownership equity in the issuing corporation.',
  'q-stock-2': 'Hint: Stock prices move with continuous market supply, demand, company profits, and macroeconomic trends.',
  'q-stock-3': 'Hint: Common stocks represent market risk investments and do not carry FDIC deposit insurance.',
  'q-stock-4': 'Hint: Cash distributions paid out of corporate earnings to stockholders are called dividends.',
  'q-etf-1': 'Hint: An ETF bundles an entire basket of stocks or bonds together and trades like a single stock on an exchange.',
  'q-etf-2': 'Hint: Spreading investments across hundreds of companies in one fund provides instant portfolio diversification.',
  'q-etf-3': 'Hint: The ongoing annual percentage fee deducted to manage the fund is called the expense ratio.',
  'q-etf-4': 'Hint: ETFs trade intraday with real-time price updates while stock markets are open.',
  'q-opt-1': 'Hint: Call options give the right to buy shares; Put options give the right to sell shares.',
  'q-opt-2': 'Hint: Options contracts have an expiration date after which expired contracts have zero value.',
  'q-opt-3': 'Hint: Options carry high leverage risk and buyers can lose 100% of the premium paid.',
  'q-opt-4': 'Hint: The cash price paid upfront to purchase an option contract is known as the option premium.',
};

// --- Bridge to Practice challenges (one per topic) ---
interface BridgeChallenge {
  question: string;
  scenario: string;
  options: [string, string];
  correctIndex: 0 | 1;
  rightFeedback: string;
  wrongFeedback: string;
  tuckSays: string;
}

const BRIDGE_CHALLENGES: Record<string, BridgeChallenge> = {
  'cd-basics': {
    scenario: "Maya put $1,000 into a 12-month CD at 5.0% APY. She needs cash after only 6 months and faces a 90-day interest early-withdrawal penalty.",
    question: "How much interest does Maya forfeit in the early break penalty?",
    options: [
      "~$12.50 (90 days of interest on $1,000 at 5%)",
      "~$50.00 (the full 12-month yield)",
    ],
    correctIndex: 0,
    rightFeedback: "Nailed it! 90/365 × 5% × $1,000 ≈ $12.33. She loses less than a Starbucks run per month she locked in.",
    wrongFeedback: "Not quite — the penalty is only 90 days of interest, not the full year. 90/365 × 5% × $1,000 ≈ $12.33.",
    tuckSays: "Tuck says: Real-world math check complete! That penalty stings less when you know the number upfront 🔒🧮",
  },
  'hysa-basics': {
    scenario: "Maya has $2,000 in emergency cash. Option A: a traditional savings account at 0.01% APY. Option B: an HYSA at 4.5% APY.",
    question: "How much MORE interest does the HYSA pay after 1 year?",
    options: [
      "About $89.80 more (the HYSA wins big)",
      "About $0.20 more (barely any difference)",
    ],
    correctIndex: 0,
    rightFeedback: "Exactly! HYSA earns ≈$90 vs ≈$0.20 from the old savings account. That's 450× more interest on the same cash!",
    wrongFeedback: "Think again — 4.5% on $2,000 = $90, while 0.01% on $2,000 = only $0.20. The HYSA earns $89.80 more!",
    tuckSays: "Tuck says: $89.80 vs $0.20 — same FDIC safety, wildly different rewards! 💸⚡",
  },
  'stock-basics': {
    scenario: "Maya has $500 to invest for 10 years. Choice A: buy stock in one tech company she loves. Choice B: buy a broad S&P 500 ETF.",
    question: "Which approach better manages single-company risk?",
    options: [
      "The S&P 500 ETF — spreads risk across 500 companies",
      "The single stock — concentrated bet on one winner",
    ],
    correctIndex: 0,
    rightFeedback: "Smart pick! If that one company flops, an ETF holder barely notices. A single-stock holder could lose everything.",
    wrongFeedback: "Concentration risk! A single company can go to $0 — an ETF across 500 firms absorbs any one company going bankrupt.",
    tuckSays: "Tuck says: One stock is a bet, an index ETF is a strategy! 🛡️📈",
  },
  'etf-basics': {
    scenario: "Maya compares two funds: Fund A charges 0.03% expense ratio, Fund B charges 1.0%. Both start at $5,000 and earn 7% annually over 30 years.",
    question: "Which fund leaves Maya with more money after 30 years?",
    options: [
      "Fund A (0.03% fee) — saves thousands in fees",
      "Fund B (1.0% fee) — higher fee = better management",
    ],
    correctIndex: 0,
    rightFeedback: "Correct! Over 30 years, that 0.97% fee difference compounds into roughly $10,000+ extra for Maya in the low-fee fund.",
    wrongFeedback: "Fees compound against you! Over 30 years, the difference between 0.03% and 1.0% can cost $10,000+ in lost returns.",
    tuckSays: "Tuck says: Expense ratios seem tiny but compound against you over decades — keep fees tiny! 🏷️💎",
  },
  'options-intro': {
    scenario: "Maya pays $3.00 premium for one Call option contract (100 shares) on a stock at a $50 strike price.",
    question: "What is Maya's maximum possible loss on this trade?",
    options: [
      "$300 total (100 shares × $3.00 premium paid)",
      "Unlimited — she must buy all shares no matter what",
    ],
    correctIndex: 0,
    rightFeedback: "Perfect! Buyers of options can only lose the premium paid. Max loss = $3.00 × 100 = $300.",
    wrongFeedback: "Options buyers have LIMITED risk! The worst case is losing the $300 premium if the option expires worthless.",
    tuckSays: "Tuck says: Knowing your max loss before every trade is Rule #1 of risk management! 📜🛡️",
  },
};

const TOPIC_QUIZ_HINTS: Record<string, Record<string, string>> = {
  'quiz-cd-basics': {
    q1: QUIZ_HINTS.q1,
    q2: QUIZ_HINTS.q2,
    q3: QUIZ_HINTS.q3,
    q4: QUIZ_HINTS.q4,
  },
  'quiz-hysa-basics': {
    q1: QUIZ_HINTS['q-hysa-2'],
    q2: QUIZ_HINTS['q-hysa-3'],
    q3: QUIZ_HINTS['q-hysa-4'],
    q4: 'Hint: When inflation outpaces your APY, your real purchasing power declines even though your balance grows nominally.',
  },
  'quiz-stock-basics': {
    q1: QUIZ_HINTS['q-stock-1'],
    q2: 'Hint: FDIC insures bank deposits; SIPC protects brokerage custody up to $500k, never market price losses.',
    q3: QUIZ_HINTS['q-stock-4'],
    q4: 'Hint: Putting all your money in one company exposes you to company-specific (idiosyncratic) risk.',
  },
  'quiz-etf-basics': {
    q1: QUIZ_HINTS['q-etf-1'],
    q2: QUIZ_HINTS['q-etf-4'],
    q3: QUIZ_HINTS['q-etf-3'],
    q4: QUIZ_HINTS['q-etf-2'],
  },
  'quiz-options-intro': {
    q1: QUIZ_HINTS['q-opt-1'],
    q2: QUIZ_HINTS['q-opt-4'],
    q3: QUIZ_HINTS['q-opt-2'],
    q4: QUIZ_HINTS['q-opt-3'],
  },
};

function renderFormattedInlineText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-[#222038]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

interface ParsedSection {
  title: string;
  lines: string[];
}

function parseLessonMarkdown(markdown: string): ParsedSection[] {
  const rawSections = markdown.split(/(?=###\s+)/g);
  const sections: ParsedSection[] = [];

  for (const raw of rawSections) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lines = trimmed.split('\n');
    let title = 'Core Concepts';
    let contentLines = lines;

    if (lines[0].startsWith('### ')) {
      title = lines[0].replace('### ', '').trim();
      contentLines = lines.slice(1);
    }

    sections.push({
      title,
      lines: contentLines,
    });
  }

  return sections;
}

function renderSectionLines(lines: string[]) {
  const elements: React.ReactNode[] = [];
  let currentList: { type: 'bullet' | 'ordered'; items: string[] } | null = null;

  const flushList = () => {
    if (!currentList) return;
    if (currentList.type === 'ordered') {
      elements.push(
        <div key={elements.length} className="space-y-2 my-2">
          {currentList.items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fbfaff] border border-[#e8e4f1]"
            >
              <span className="w-5 h-5 rounded-md bg-[#eee6ff] text-[#4f32a9] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="text-xs sm:text-sm leading-relaxed text-[#383354] flex-1">
                {renderFormattedInlineText(item)}
              </div>
            </div>
          ))}
        </div>
      );
    } else {
      elements.push(
        <div key={elements.length} className="space-y-2 my-2">
          {currentList.items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#fbfaff] border border-[#e8e4f1]"
            >
              <span className="w-2 h-2 rounded-full bg-[#5637ca] shrink-0 mt-2 ml-1" />
              <div className="text-xs sm:text-sm leading-relaxed text-[#383354] flex-1">
                {renderFormattedInlineText(item)}
              </div>
            </div>
          ))}
        </div>
      );
    }
    currentList = null;
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      return;
    }

    const numMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      if (!currentList || currentList.type !== 'ordered') {
        flushList();
        currentList = { type: 'ordered', items: [] };
      }
      currentList.items.push(numMatch[1]);
      return;
    }

    const bulletMatch = trimmed.match(/^-\s+(.*)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'bullet') {
        flushList();
        currentList = { type: 'bullet', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      return;
    }

    flushList();
    elements.push(
      <p key={elements.length} className="leading-relaxed text-[#383354] my-1.5">
        {renderFormattedInlineText(trimmed)}
      </p>
    );
  });

  flushList();
  return elements;
}

type ConceptProgress = { understoodMap: Record<number, boolean>; checkList: boolean[] };

function isConceptProgress(value: unknown): value is ConceptProgress {
  return isRecord(value) && isRecord(value.understoodMap)
    && Object.values(value.understoodMap).every((item) => typeof item === 'boolean')
    && Array.isArray(value.checkList) && value.checkList.length === 3
    && value.checkList.every((item) => typeof item === 'boolean');
}

function isQuizProgress(value: unknown): value is Record<string, ProgressItem> {
  return isRecord(value) && Object.values(value).every((item) => isRecord(item)
    && typeof item.lesson_id === 'string' && typeof item.quiz_version === 'number'
    && typeof item.attempt_count === 'number' && typeof item.completed === 'boolean'
    && typeof item.latest_score_pct === 'string' && typeof item.best_score_pct === 'string');
}

function BridgeToPracticePanel({
  topicId,
  storageScope,
  onTuckUpdate,
  onBridgeComplete,
}: {
  topicId: string;
  storageScope?: string;
  onTuckUpdate: (speech: string) => void;
  onBridgeComplete: () => void;
}) {
  const challenge = BRIDGE_CHALLENGES[topicId] || BRIDGE_CHALLENGES['cd-basics'];
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const [awardedBridge, setAwardedBridge] = useState(false);

  const isCorrect = selected === challenge.correctIndex;

  const handleSelect = (optIdx: number) => {
    if (isCorrect) return; // locked once solved
    setSelected(optIdx);
    const correct = optIdx === challenge.correctIndex;
    if (correct) {
      soundFx.playCoinPing();
      onTuckUpdate(challenge.tuckSays);
      if (!awardedBridge) {
        setAwardedBridge(true);
        const currentAura = loadAuraState(storageScope);
        const awarded = syncLearningAwards(
          currentAura,
          { [`bridge:${topicId}`]: 50 },
          storageScope
        );
        if (awarded !== currentAura && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage'));
        }
      }
    } else {
      soundFx.playFailureBuzzer();
      onTuckUpdate(`Tuck says: ${challenge.wrongFeedback}`);
    }
  };

  return (
    <div
      data-testid="bridge-to-practice"
      className="fw-panel p-5 sm:p-6 space-y-4 bg-gradient-to-br from-[#f6f3ff] to-[#edf9f0] border-2 border-[#b8f0cc]"
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="fw-tile fw-lime" aria-hidden="true">🌉</span>
        <div>
          <span className="fw-kicker text-[#1a7a3f]">Bridge to Practice</span>
          <h4 className="text-lg font-black text-[#17122e] tracking-tight">
            Apply What You Learned · <span className="text-[#1a7a3f]">+50 Aura</span>
          </h4>
        </div>
      </div>

      {/* Scenario */}
      <div className="fw-feedback fw-lavender text-sm leading-relaxed">
        <span className="font-bold text-[#4f32a9]">📋 Scenario: </span>
        <span className="text-[#383354]">{challenge.scenario}</span>
      </div>

      {/* Question */}
      <p className="text-sm font-bold text-[#222038]">{challenge.question}</p>

      {/* Options */}
      <div className="grid grid-cols-1 gap-2.5">
        {challenge.options.map((opt, optIdx) => {
          const chosen = selected === optIdx;
          const isRightOpt = optIdx === challenge.correctIndex;
          return (
            <button
              key={optIdx}
              type="button"
              onClick={() => handleSelect(optIdx)}
              disabled={isCorrect}
              className={`p-3.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                chosen
                  ? isRightOpt
                    ? 'bg-[#e3f3d9] border-[#a7da8f] text-[#285137]'
                    : 'bg-[#ffe9da] border-[#f5cdb2] text-[#7b402a] cursor-pointer'
                  : isCorrect
                    ? 'bg-white border-[#e8e4f1] text-[#aaa8bd] opacity-50'
                    : 'bg-white hover:bg-[#f6f3ff] border-[#e8e4f1] text-[#222038] cursor-pointer'
              }`}
            >
              <span>{opt}</span>
              {chosen && isRightOpt && (
                <span className="text-xs font-black shrink-0 text-[#285137]">✓ +50 Aura</span>
              )}
              {chosen && !isRightOpt && (
                <span className="text-xs font-black shrink-0 text-[#7b402a]">↺ Try other</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {selected !== undefined && (
        <div
          role="status"
          className={`fw-feedback text-sm font-bold ${isCorrect ? 'fw-mint' : 'fw-peach'}`}
        >
          {isCorrect
            ? `🎉 ${challenge.rightFeedback}`
            : `💡 ${challenge.wrongFeedback}`}
          {isCorrect && (
            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#285137] text-white text-xs font-black">
              +50 Aura!
            </span>
          )}
        </div>
      )}

      {/* Continue CTA */}
      {selected !== undefined && (
        <div className="flex flex-wrap items-center gap-3">
          {isCorrect ? (
            <button
              type="button"
              onClick={onBridgeComplete}
              className="fw-button text-sm w-full sm:w-auto"
            >
              Awesome! Take the Quiz →
            </button>
          ) : (
            <button
              type="button"
              onClick={onBridgeComplete}
              className="fw-quiet text-xs"
            >
              Skip to Quiz →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function DuolingoLessonDeck({
  topicId,
  fontSize,
  storageKey,
  storageScope,
  onTuckUpdate,
  onJumpToQuiz,
}: {
  topicId: string;
  fontSize: 'normal' | 'large';
  storageKey?: string;
  storageScope?: string;
  onTuckUpdate: (speech: string) => void;
  onJumpToQuiz: () => void;
}) {
  const cards = TOPIC_MICRO_CARDS[topicId] || TOPIC_MICRO_CARDS['cd-basics'];
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [quickCheckSelections, setQuickCheckSelections] = useState<Record<string, number>>({});
  const [deckCelebrated, setDeckCelebrated] = useState<boolean>(false);
  const [bridgeDone, setBridgeDone] = useState<boolean>(false);

  const [, setConceptProgress] = useStoredPractice<ConceptProgress>(storageKey, () => (
    (storageKey && readPractice(storageKey, isConceptProgress)) || { understoodMap: {}, checkList: [false, false, false] }
  ));

  const activeCard = cards[activeCardIdx] || cards[0];
  const cardAnswer = quickCheckSelections[activeCard.id];
  const isCardCorrect = cardAnswer === activeCard.quickCheck.correctIndex;

  const selectCard = (idx: number) => {
    soundFx.playTactileClick();
    setActiveCardIdx(idx);
    const nextCard = cards[idx];
    if (nextCard) {
      onTuckUpdate(nextCard.tuckSays);
    }
  };

  const handleQuickCheck = (optionIdx: number) => {
    setQuickCheckSelections((prev) => ({ ...prev, [activeCard.id]: optionIdx }));
    const correct = optionIdx === activeCard.quickCheck.correctIndex;
    if (correct) {
      soundFx.playCoinPing();
      onTuckUpdate(`Tuck says: ${activeCard.quickCheck.rightFeedback} 🌟`);
      setConceptProgress((prev) => ({
        ...prev,
        understoodMap: { ...prev.understoodMap, [activeCardIdx]: true },
      }));

      // Award +25 Aura for answering this card's quick check correctly (once per card)
      const currentAura = loadAuraState(storageScope);
      const awarded = syncLearningAwards(
        currentAura,
        { [`lesson-card:${topicId}:${activeCard.id}`]: 25 },
        storageScope
      );
      if (awarded !== currentAura && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage'));
      }
    } else {
      soundFx.playFailureBuzzer();
      onTuckUpdate(`Tuck says: ${activeCard.quickCheck.wrongFeedback}`);
    }
  };

  const handleNextOrFinish = () => {
    setConceptProgress((prev) => ({
      ...prev,
      understoodMap: { ...prev.understoodMap, [activeCardIdx]: true },
    }));

    if (activeCardIdx < cards.length - 1) {
      const nextIdx = activeCardIdx + 1;
      soundFx.playTactileClick();
      setActiveCardIdx(nextIdx);
      onTuckUpdate(cards[nextIdx].tuckSays);
    } else {
      soundFx.playSuccessChord();
      triggerConfetti({ particleCount: 70 });
      setDeckCelebrated(true);
      onTuckUpdate('Tuck says: Cards complete! Now put your knowledge to the test on the Bridge to Practice! 🌉');
    }
  };

  return (
    <div className="space-y-4">
      {/* Native Mission Step Meter */}
      <div className="fw-step-meter">
        {cards.map((card, idx) => (
          <span
            key={card.id}
            data-active={idx <= activeCardIdx ? 'true' : undefined}
            onClick={() => selectCard(idx)}
            className="cursor-pointer"
          >
            {idx + 1}. {card.title}
          </span>
        ))}
      </div>

      {/* Clean Mission Card */}
      <div className="fw-panel p-5 sm:p-6 space-y-4 bg-white">
        <div className="flex items-center gap-3.5">
          <span className={`fw-tile fw-${activeCard.tone}`} aria-hidden="true">
            {activeCard.icon}
          </span>
          <div>
            <span className="fw-kicker">{activeCard.badge}</span>
            <h4 className="text-xl font-black text-[#222038] tracking-tight">
              {activeCard.title}
            </h4>
          </div>
        </div>

        <p className={`fw-body text-[#383354] leading-relaxed ${fontSize === 'large' ? 'text-lg' : 'text-base'}`}>
          {activeCard.body}
        </p>

        <div className="fw-feedback fw-lavender text-sm font-semibold flex items-center gap-2">
          <span aria-hidden="true">🎯</span>
          <span>Takeaway: {activeCard.takeaway}</span>
        </div>

        {/* 1-Tap Quick Check */}
        <div className="pt-2">
          <p className="text-sm font-bold text-[#222038] mb-2.5">
            {activeCard.quickCheck.prompt}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeCard.quickCheck.options.map((opt, optIdx) => {
              const chosen = cardAnswer === optIdx;
              const isRightOpt = optIdx === activeCard.quickCheck.correctIndex;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleQuickCheck(optIdx)}
                  className={`p-3.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                    chosen
                      ? isRightOpt
                        ? 'bg-[#e3f3d9] border-[#a7da8f] text-[#285137]'
                        : 'bg-[#ffe9da] border-[#f5cdb2] text-[#7b402a]'
                      : 'bg-white hover:bg-[#f6f3ff] border-[#e8e4f1] text-[#222038]'
                  }`}
                >
                  <span>{opt}</span>
                  {chosen && (
                    <span className="text-xs font-black shrink-0">
                      {isRightOpt ? '✓ +25 Aura' : '↺ Try other'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {cardAnswer !== undefined && (
            <div
              role="status"
              className={`fw-feedback mt-2.5 text-xs font-bold ${
                isCardCorrect ? 'fw-mint' : 'fw-peach'
              }`}
            >
              {isCardCorrect
                ? `🎉 ${activeCard.quickCheck.rightFeedback}`
                : `💡 ${activeCard.quickCheck.wrongFeedback}`}
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-[#e8e4f1]">
          <button
            type="button"
            disabled={activeCardIdx === 0}
            onClick={() => selectCard(Math.max(0, activeCardIdx - 1))}
            className="fw-quiet text-xs"
          >
            ← Previous
          </button>

          <button
            type="button"
            onClick={handleNextOrFinish}
            className="fw-button text-xs"
          >
            {activeCardIdx === cards.length - 1 ? 'Finish Lesson 🎉' : 'Next Card →'}
          </button>
        </div>
      </div>

      {/* Bridge to Practice — shown after deck completion, before quiz */}
      {deckCelebrated && !bridgeDone && (
        <BridgeToPracticePanel
          topicId={topicId}
          storageScope={storageScope}
          onTuckUpdate={onTuckUpdate}
          onBridgeComplete={() => {
            setBridgeDone(true);
            onTuckUpdate('Tuck says: Bridge cleared! Now take the quiz to claim your +150 Aura! 🎉');
            onJumpToQuiz();
          }}
        />
      )}

      {/* Post-bridge quiz CTA */}
      {deckCelebrated && bridgeDone && (
        <div
          role="status"
          className="fw-feedback fw-mint flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
        >
          <div>
            <p className="text-sm font-black">🎉 Lesson + Bridge Complete! +150 Aura up for grabs!</p>
            <p className="text-xs opacity-90 mt-0.5">
              You mastered the concepts and applied them! Take the Knowledge Check Quiz to claim your points.
            </p>
          </div>
          <button
            type="button"
            onClick={onJumpToQuiz}
            className="fw-button-lime text-xs whitespace-nowrap"
          >
            Take Mastery Quiz ↓
          </button>
        </div>
      )}
    </div>
  );
}

export function LearningView({
  apiClient = defaultApiClient,
  useInternalScoring,
  initialTopicId,
  storageScope,
  quizzes = QUIZZES,
  serverAnswerKeys = SERVER_ANSWER_KEYS,
  onProgressUpdate,
}: LearningViewProps) {
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(() => {
    if (initialTopicId === null) return null;
    if (initialTopicId === undefined) return 'cd-basics';
    return normalizeTopicId(initialTopicId);
  });
  const quizHeading = useRef<HTMLHeadingElement>(null);
  const topicHeading = useRef<HTMLHeadingElement>(null);

  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [isOverviewOpen, setIsOverviewOpen] = useState<boolean>(false);

  // Tuck live speech reaction
  const [tuckSpeechOverride, setTuckSpeechOverride] = useState<string | null>(null);

  // Hint expansion tracking per question id
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});

  // Active quiz state for current topic
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [attemptResult, setAttemptResult] = useState<QuizAttemptResponse | null>(null);

  const shouldScoreLocally = useInternalScoring ?? (apiClient.fixtureMode || typeof process !== 'undefined');
  const progressStorageKey = storageScope && shouldScoreLocally ? `quiz-progress:${storageScope}` : undefined;
  const [progressMap, setProgressMap] = useStoredPractice<Record<string, ProgressItem>>(progressStorageKey, () => {
    const stored = progressStorageKey && readPractice(progressStorageKey, isQuizProgress);
    if (stored) return stored;
    const initial: Record<string, ProgressItem> = {};
    for (const topic of LESSON_SUMMARIES) {
      initial[topic.id] = {
        lesson_id: topic.id,
        quiz_version: 1,
        attempt_count: 0,
        best_score_pct: '0.00',
        latest_score_pct: '0.00',
        completed: false,
      };
    }
    return initial;
  });

  useEffect(() => {
    if (!storageScope || shouldScoreLocally) return;
    let active = true;
    void apiClient.getProgress().then(({ items }) => {
      if (active) setProgressMap((current) => ({
        ...current,
        ...Object.fromEntries(items.filter((item) => item.attempt_count >= (current[item.lesson_id]?.attempt_count ?? 0))
          .map((item) => [item.lesson_id, item])),
      }));
    }).catch(() => { /* Quiz submission will surface connection or session errors. */ });
    return () => { active = false; };
  }, [apiClient, setProgressMap, shouldScoreLocally, storageScope]);

  const normalizedSelectedId = selectedTopicId ? normalizeTopicId(selectedTopicId) : 'cd-basics';
  const activeLesson: Lesson = LESSONS[normalizedSelectedId] || LESSONS['cd-basics'];
  const activeQuiz: Quiz = quizzes[activeLesson.quiz_id] || quizzes['quiz-cd-basics'];
  const activeProgress: ProgressItem = progressMap[normalizedSelectedId] || {
    lesson_id: normalizedSelectedId,
    quiz_version: 1,
    attempt_count: 0,
    best_score_pct: '0.00',
    latest_score_pct: '0.00',
    completed: false,
  };

  const completedCount = Object.values(progressMap).filter((p) => p.completed).length;
  const girlMission = GIRL_MISSIONS[normalizedSelectedId] || GIRL_MISSIONS['cd-basics'];
  const defaultTuckLine =
    (TOPIC_MICRO_CARDS[normalizedSelectedId]?.[0]?.tuckSays) ||
    'Tuck says: Think of a CD like a time capsule for your money! 🐕🔒';
  const activeTuckSpeech = tuckSpeechOverride || defaultTuckLine;
  const fullGuideSections = useMemo(() => parseLessonMarkdown(activeLesson.body), [activeLesson.body]);

  // Handle switching topic
  const handleSelectTopic = (topicId: string) => {
    const nextTopic = normalizeTopicId(topicId);
    soundFx.playTactileClick();
    setSelectedTopicId(nextTopic);
    setSelectedAnswers({});
    setValidationError(null);
    setAttemptResult(null);
    setOpenHints({});
    setTuckSpeechOverride(null);
  };

  const scrollToLesson = () => {
    soundFx.playTactileClick();
    topicHeading.current?.focus({ preventScroll: true });
    topicHeading.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };

  const scrollToQuiz = () => {
    soundFx.playTactileClick();
    quizHeading.current?.focus({ preventScroll: true });
    quizHeading.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };

  const handleOptionSelect = (questionId: string, optionId: string) => {
    soundFx.playTactileClick();
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
    if (validationError) {
      setValidationError(null);
    }
  };

  const toggleHint = (qId: string) => {
    soundFx.playTactileClick();
    setOpenHints((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const unansweredQuestions = activeQuiz.questions.filter((q) => !selectedAnswers[q.id]);

    if (unansweredQuestions.length > 0) {
      soundFx.playFailureBuzzer();
      setValidationError(
        `Please answer all questions before submitting. (${unansweredQuestions.length} unanswered)`
      );
      return;
    }

    const attemptRequest: QuizAttemptRequest = {
      quiz_version: activeQuiz.version,
      answers: activeQuiz.questions.map((q) => ({
        question_id: q.id,
        option_id: selectedAnswers[q.id],
      })),
    };

    setIsSubmitting(true);

    try {
      let response: QuizAttemptResponse;

      if (shouldScoreLocally) {
        const serverKey = serverAnswerKeys[activeQuiz.id] || {
          answerKey: {},
          explanations: {},
        };
        response = evaluateQuizAttempt(activeQuiz, attemptRequest, serverKey);
      } else {
        response = await apiClient.submitQuizAttempt(activeQuiz.id, attemptRequest);
      }

      setAttemptResult(response);

      const newScoreNum = parseFloat(response.score_pct) || 0;

      if (response.passed) {
        soundFx.playSuccessChord();
        triggerConfetti({ particleCount: 95 });
        setTuckSpeechOverride(
          `Tuck says: YES!! ${response.score_pct}% mastery — +150 Aura! You totally nailed this! 🎉🏆`
        );
        const currentAura = loadAuraState(storageScope);
        const awarded = syncLearningAwards(
          currentAura,
          { [`lesson-quiz:${normalizedSelectedId}`]: 150 },
          storageScope
        );
        if (awarded !== currentAura && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage'));
        }
        questTracker.recordQuiz(newScoreNum, storageScope);
      } else {
        soundFx.playFailureBuzzer();
        setTuckSpeechOverride(
          'Tuck says: Almost there! Check my quick explanations below and give it one more shot! 💪'
        );
      }

      const buildNextProgress = (base: Record<string, ProgressItem>) => {
        const current = base[normalizedSelectedId] || {
          lesson_id: normalizedSelectedId,
          quiz_version: activeQuiz.version,
          attempt_count: 0,
          best_score_pct: '0.00',
          latest_score_pct: '0.00',
          completed: false,
        };

        const currentBestNum = parseFloat(current.best_score_pct) || 0;
        const updated: ProgressItem = {
          lesson_id: normalizedSelectedId,
          quiz_version: activeQuiz.version,
          attempt_count: current.attempt_count + 1,
          best_score_pct:
            newScoreNum > currentBestNum ? response.score_pct : current.best_score_pct,
          latest_score_pct: response.score_pct,
          completed: current.completed || response.passed,
        };

        return { ...base, [normalizedSelectedId]: updated };
      };

      setProgressMap((prev) => buildNextProgress(prev));
      onProgressUpdate?.(buildNextProgress(progressMap));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to score quiz attempt';
      setValidationError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryQuiz = () => {
    soundFx.playTactileClick();
    setSelectedAnswers({});
    setValidationError(null);
    setAttemptResult(null);
    setTuckSpeechOverride('Tuck says: Fresh start! Take your time and trust what you learned! 🐾');
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const totalQuestions = activeQuiz.questions.length;
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#222038]">
      <TabOverviewModal
        tab="learning"
        isOpen={isOverviewOpen}
        onClose={() => setIsOverviewOpen(false)}
      />

      {/* Header matching Mission Map */}
      <header className="fw-section-heading">
        <div>
          <p className="fw-kicker">Financial Education &amp; Learning</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#17122e]">
            Lessons
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="fw-meta">
            Completed: {completedCount} of {LESSON_SUMMARIES.length} Topics
          </span>
          <button
            type="button"
            onClick={() => setIsOverviewOpen(true)}
            aria-label="What is Learn Tab?"
            className={FW_QUIET}
          >
            💡 Guide
          </button>
        </div>
      </header>

      {/* Mission Grid: 5 Topics matching the 3-column Mission Map */}
      <nav aria-label="Topics Navigation">
        <ol className="fw-mission-grid" role="list">
          {LESSON_SUMMARIES.map((topic: LessonSummary, idx: number) => {
            const isSelected = selectedTopicId !== null && topic.id === normalizedSelectedId;
            const isDone = progressMap[topic.id]?.completed;
            const visual = TOPIC_VISUALS[topic.id] || { icon: '◈', tone: 'fw-lavender' };

            return (
              <li key={topic.id}>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTopic(topic.id);
                    topicHeading.current?.focus({ preventScroll: true });
                    topicHeading.current?.scrollIntoView?.({ block: 'center' });
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`fw-panel fw-mission-tile transition-all ${
                    isSelected ? 'ring-2 ring-[#7c5bea] shadow-sm bg-[#faf8ff]' : ''
                  }`}
                >
                  <span className={`fw-tile ${visual.tone}`} aria-hidden="true">
                    {visual.icon}
                  </span>
                  <span className="fw-mission-copy">
                    <small>Unit {idx + 1} · {topic.topic}</small>
                    <strong>{topic.title}</strong>
                  </span>
                  <span
                    className="fw-mission-indicator"
                    aria-label={isDone ? 'Completed' : isSelected ? 'Active' : undefined}
                  >
                    {isDone ? '✓' : <span aria-hidden="true">▶</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {!selectedTopicId ? (
        <section
          aria-label="Topic Selection Guide"
          className="fw-panel p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-5 bg-gradient-to-r from-[#faf8ff] to-[#f4fde8]"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-[#dfd5f8] grid place-items-center p-2 shrink-0">
            <Tuck className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <span className="fw-kicker !text-xs text-[#5637ca]">Interactive Learning Units</span>
            <h2 className="text-xl sm:text-2xl font-black text-[#222038] tracking-tight mt-0.5">
              Pick a topic above to begin
            </h2>
            <p className="text-xs sm:text-sm text-[#4b4563] leading-relaxed mt-1 max-w-2xl">
              Select any unit card above to open its interactive lesson deck, follow Coach Tuck’s bite-sized pro tips, and test your skills with a knowledge check quiz to earn <strong>+150 Aura</strong>!
            </p>
          </div>
        </section>
      ) : (
        <>
          {/* Back button and current unit breadcrumb */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                soundFx.playTactileClick();
                setSelectedTopicId(null);
              }}
              className="fw-quiet text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              aria-label="Back to all topics"
            >
              <span>←</span> <span>Back to all topics</span>
            </button>
            <span className="text-xs font-bold text-[#615d76]">
              Viewing Unit {LESSON_SUMMARIES.findIndex((s) => s.id === normalizedSelectedId) + 1} of {LESSON_SUMMARIES.length} · {activeLesson.title}
            </span>
          </div>

          {/* Maya & Tuck Study Companions (Clean .fw-panel) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Maya Story Prompt */}
            <section
              aria-label="Maya Mission Challenge"
              className="fw-panel p-4 flex items-center gap-3.5 bg-gradient-to-r from-[#fffcf2] to-[#fffdfa]"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-[#edd78a] bg-[#272047] shrink-0">
                <img
                  src={paydayCover}
                  alt="Maya introducing the mission challenge"
                  className="w-full h-full object-cover object-[74%_18%] scale-125"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="fw-kicker !text-[10px] text-[#8c6700] mb-0.5">
                  🎯 {girlMission.title}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[#222038] leading-snug">
                  &ldquo;{girlMission.challenge}&rdquo;
                </p>
              </div>
            </section>

            {/* Coach Tuck Advice */}
            <section
              aria-label="Tuck's Study Companion"
              className="fw-panel p-4 flex items-center gap-3.5 bg-gradient-to-r from-[#f7f3ff] to-[#f5faff]"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white border border-[#dfd5f8] grid place-items-center p-1 shrink-0">
                <Tuck className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="fw-kicker !text-[10px] text-[#5637ca] mb-0.5">
                  🐾 Coach Tuck
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[#222038] leading-snug">
                  {activeTuckSpeech}
                </p>
              </div>
            </section>
          </div>

      {/* Active Lesson Player Card */}
      <article className="fw-panel fw-player-card space-y-6">
        {/* Header row with topic info and controls */}
        <div className="space-y-3.5 border-b border-[#e8e4f1] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="fw-kicker !text-xs px-2.5 py-1 rounded-md bg-[#eee6ff] text-[#4f32a9]">
                {activeLesson.topic}
              </span>
              <span
                data-testid="verified-curriculum-badge"
                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md bg-[#e3f3d9] text-[#285137]"
              >
                ✓ Verified Curriculum
              </span>
            </div>

            <button
              type="button"
              title="Toggle larger reading font size"
              aria-pressed={fontSize === 'large'}
              onClick={() => setFontSize((f) => (f === 'normal' ? 'large' : 'normal'))}
              className={FW_QUIET}
            >
              {fontSize === 'normal' ? 'Aa+' : 'Aa-'}
            </button>
          </div>

          <h3
            ref={topicHeading}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-black tracking-tight text-[#17122e]"
          >
            {activeLesson.title}
          </h3>

          {/* Stepper Navigation: 3 Steps */}
          <nav aria-label="Lesson Progress Steps" className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#f3effa]">
            <button
              type="button"
              onClick={scrollToLesson}
              className="py-2 px-3 rounded-lg text-xs sm:text-sm font-bold bg-[#272047] text-[#dbfb84] flex items-center justify-center gap-2 transition-all cursor-pointer select-none"
            >
              <span>📖 Step 1: Lesson</span>
            </button>
            <button
              type="button"
              onClick={scrollToLesson}
              className="py-2 px-3 rounded-lg text-xs sm:text-sm font-bold bg-white hover:bg-[#f6f3ff] text-[#1a7a3f] flex items-center justify-center gap-2 border border-[#e8e4f1] transition-all cursor-pointer select-none"
            >
              <span>🌉 Step 2: Apply</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#e3f3d9] text-[#1a7a3f] font-black">
                +50 Aura
              </span>
            </button>
            <button
              type="button"
              onClick={scrollToQuiz}
              className="py-2 px-3 rounded-lg text-xs sm:text-sm font-bold bg-white hover:bg-[#f6f3ff] text-[#4f32a9] flex items-center justify-center gap-2 border border-[#e8e4f1] transition-all cursor-pointer select-none"
            >
              <span>🎯 Step 3: Quiz</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#dbfb84] text-[#272047] font-black">
                +150 Aura
              </span>
            </button>
          </nav>
        </div>

        {/* STEP 1: Interactive Lesson Cards */}
        <div className="space-y-5">
          <DuolingoLessonDeck
            key={normalizedSelectedId}
            topicId={normalizedSelectedId}
            fontSize={fontSize}
            storageKey={storageScope && `concepts:${storageScope}:${normalizedSelectedId}`}
            storageScope={storageScope}
            onTuckUpdate={(speech) => setTuckSpeechOverride(speech)}
            onJumpToQuiz={scrollToQuiz}
          />

          {/* Reference Textbook & Primary Sources */}
          <details className="rounded-xl border border-[#e8e4f1] bg-[#fbfaff] p-4 text-xs group">
            <summary className="font-bold cursor-pointer text-[#5637ca] select-none flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span>📖</span>
                <span>Deep-Dive Reference Textbook &amp; Official Sources (Optional)</span>
              </span>
              <span className="text-[11px] font-semibold text-[#7c5bea]">Click to expand</span>
            </summary>

            <div className="mt-3 pt-3 border-t border-[#e8e4f1] space-y-4">
              <div className={`space-y-4 ${fontSize === 'large' ? 'text-base' : 'text-sm'}`}>
                {fullGuideSections.map((section, idx) => (
                  <div key={idx} className="space-y-1">
                    <h4 className="font-black text-[#222038]">{section.title}</h4>
                    {renderSectionLines(section.lines)}
                  </div>
                ))}
              </div>

              {/* Authoritative Sources */}
              <div className="border-t border-[#e8e4f1] pt-3.5">
                <h4 className="fw-kicker mb-2">Authoritative Primary Sources</h4>
                <ul className="space-y-1 text-xs" aria-label="Authoritative Source Links">
                  {activeLesson.source_links.map((link, idx) => (
                    <li key={idx}>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#5637ca] hover:underline font-medium break-all inline-flex items-center gap-1.5"
                      >
                        <span className="text-[#7c5bea] text-[10px]" aria-hidden="true">↗</span>
                        <span>{link}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        </div>

        {/* STEP 3 DIVIDER */}
        <div className="pt-4 flex items-center gap-3">
          <div className="h-px bg-[#e8e4f1] flex-1" />
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#272047] text-white text-xs font-bold uppercase tracking-wider">
            <span>🎯</span>
            <span>Step 3 · Knowledge Check Quiz</span>
          </div>
          <div className="h-px bg-[#e8e4f1] flex-1" />
        </div>

        {/* Topic Progress Summary */}
        <div className="fw-panel p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#faf8ff]">
          <div className="flex items-center gap-3">
            <span className="fw-tile fw-mint" aria-hidden="true">
              🏆
            </span>
            <div>
              <h4 className="text-sm font-bold text-[#222038]">Topic Progress Summary</h4>
              <p className="text-xs text-[#615d76]">Score 80%+ to master this skill.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="bg-white px-3 py-1.5 rounded-lg border border-[#e8e4f1]">
              <span className="text-[#615d76] font-medium">Attempts: </span>
              <span data-testid="progress-attempts" className="font-bold text-[#222038] tabular-nums">
                {activeProgress.attempt_count}
              </span>
            </div>
            <div className="bg-white px-3 py-1.5 rounded-lg border border-[#e8e4f1]">
              <span className="text-[#615d76] font-medium">Latest: </span>
              <span data-testid="progress-latest" className="font-bold text-[#222038] tabular-nums">
                {activeProgress.latest_score_pct}%
              </span>
            </div>
            <div className="bg-white px-3 py-1.5 rounded-lg border border-[#e8e4f1]">
              <span className="text-[#615d76] font-medium">Best: </span>
              <span data-testid="progress-best" className="font-bold text-[#222038] tabular-nums">
                {activeProgress.best_score_pct}%
              </span>
            </div>
            {activeProgress.completed ? (
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold bg-[#e3f3d9] text-[#285137]">
                ✓ Completed (80%+ Passed)
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold bg-[#f3effa] text-[#615d76]">
                Not Completed
              </span>
            )}
          </div>
        </div>

        {/* Knowledge Check Quiz Form */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#e8e4f1] pb-3">
            <div>
              <span className="fw-kicker">Mastery Check</span>
              <h3
                ref={quizHeading}
                tabIndex={-1}
                className="text-lg sm:text-xl font-black tracking-tight text-[#17122e]"
              >
                Knowledge Check Quiz
              </h3>
              <p className="text-xs text-[#615d76]">
                {activeQuiz.questions.length} quick questions • Score 80%+ for +150 Aura!
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#eee6ff] text-[#4f32a9]">
                Pass: 80%
              </span>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-[#272047] text-[#dbfb84] tabular-nums">
                {answeredCount}/{totalQuestions} Answered ({progressPercent}%)
              </span>
            </div>
          </div>

          {/* Validation Alert */}
          {validationError && (
            <div
              role="alert"
              className="fw-feedback fw-peach text-sm font-bold flex items-center justify-between"
            >
              <span>⚠️ {validationError}</span>
            </div>
          )}

          {/* Attempt Result Banner */}
          {attemptResult ? (
            <div className="space-y-5">
              <div
                role="alert"
                data-testid="quiz-result-banner"
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                  attemptResult.passed
                    ? 'bg-[#e3f3d9] border-[#a7da8f] text-[#285137]'
                    : 'bg-[#ffe9da] border-[#f5cdb2] text-[#7b402a]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-white border border-current/20 grid place-items-center p-1 shrink-0">
                    <Tuck className="w-full h-full object-contain" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black">
                        {attemptResult.passed ? '🎉 Passed!' : '⚠️ Needs Review'}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-white/80">
                        {attemptResult.passed ? 'Status: Passed' : 'Status: Failed'}
                      </span>
                      {attemptResult.passed && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#285137] text-white">
                          +150 Aura!
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium">
                      {attemptResult.passed
                        ? 'Congratulations! You achieved at least the 80% passing threshold.'
                        : 'You did not achieve the required 80% passing threshold. Review the explanations below and try again.'}
                    </p>
                  </div>
                </div>

                <div className="text-right sm:border-l sm:pl-6 border-current/15">
                  <div data-testid="quiz-score-pct" className="text-3xl font-black font-mono tabular-nums">
                    {attemptResult.score_pct}%
                  </div>
                  <div data-testid="quiz-correct-count" className="text-xs font-bold opacity-90">
                    {attemptResult.correct} of {attemptResult.total} correct
                  </div>
                </div>
              </div>

              {/* Explanations */}
              <div className="space-y-3">
                <h4 className="fw-kicker">Detailed Explanations</h4>
                {activeQuiz.questions.map((question, qIdx) => {
                  const feedbackItem = attemptResult.feedback.find(
                    (f) => f.question_id === question.id
                  );
                  const isCorrect = feedbackItem?.correct ?? false;
                  const selectedOptId = selectedAnswers[question.id];
                  const selectedOption = question.options.find((o) => o.id === selectedOptId);

                  return (
                    <div
                      key={question.id}
                      className={`p-4 rounded-xl border space-y-2 ${
                        isCorrect
                          ? 'bg-[#f4fde8] border-[#a7da8f]'
                          : 'bg-[#fff1e6] border-[#f5cdb2]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#222038]">
                          {qIdx + 1}. {question.prompt}
                        </p>
                        <span
                          className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full ${
                            isCorrect
                              ? 'bg-[#285137] text-white'
                              : 'bg-[#7b402a] text-white'
                          }`}
                        >
                          {isCorrect ? '✓ Correct' : '✗ Incorrect'}
                        </span>
                      </div>

                      <p className="text-xs text-[#615d76]">
                        <span className="font-bold text-[#222038]">Your selection: </span>
                        {selectedOption?.text || 'None'}
                      </p>

                      <div className="p-3 rounded-lg bg-white border border-[#e8e4f1] text-xs text-[#383354]">
                        <span className="font-bold text-[#222038]">Explanation: </span>
                        {feedbackItem?.explanation || 'No explanation provided.'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#e8e4f1] flex justify-end">
                <button
                  type="button"
                  onClick={handleRetryQuiz}
                  className={FW_BUTTON}
                >
                  Retry Quiz
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitQuiz} className="space-y-5">
              {activeQuiz.questions.map((question, qIdx) => {
                const promptId = `prompt-${question.id}`;
                const hintText =
                  TOPIC_QUIZ_HINTS[activeQuiz.id]?.[question.id] ?? QUIZ_HINTS[question.id];
                const isHintOpen = !!openHints[question.id];

                return (
                  <fieldset
                    key={question.id}
                    role="radiogroup"
                    aria-labelledby={promptId}
                    className="border border-[#e8e4f1] rounded-2xl p-4 sm:p-5 bg-[#fbfaff] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <legend
                        id={promptId}
                        className="text-sm sm:text-base font-bold text-[#222038]"
                      >
                        {qIdx + 1}. {question.prompt}
                      </legend>

                      {hintText && (
                        <button
                          type="button"
                          onClick={() => toggleHint(question.id)}
                          className={FW_QUIET}
                        >
                          <span aria-hidden="true">💡</span>
                          <span>{isHintOpen ? 'Hide Hint' : 'Need Hint?'}</span>
                        </button>
                      )}
                    </div>

                    {isHintOpen && hintText && (
                      <div className="p-3 rounded-xl bg-white border border-[#dfd5f8] text-xs text-[#4f32a9] font-medium flex items-center gap-2.5">
                        <Tuck className="w-6 h-6 object-contain shrink-0" />
                        <span>{hintText}</span>
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      {question.options.map((option, optIdx) => {
                        const inputId = `opt-${question.id}-${option.id}`;
                        const isChecked = selectedAnswers[question.id] === option.id;
                        const letter = String.fromCharCode(65 + optIdx);

                        return (
                          <div
                            key={option.id}
                            onClick={(e) => {
                              const target = e.target as HTMLElement;
                              if (target.tagName !== 'INPUT' && !target.closest('label')) {
                                handleOptionSelect(question.id, option.id);
                              }
                            }}
                            className={`flex items-start gap-3 p-3 rounded-xl border text-xs sm:text-sm transition-all cursor-pointer ${
                              isChecked
                                ? 'bg-[#f4fde8] border-[#a7da8f] text-[#285137]'
                                : 'bg-white border-[#e8e4f1] text-[#383354] hover:bg-[#faf8ff]'
                            }`}
                          >
                            <input
                              type="radio"
                              id={inputId}
                              name={`question_${question.id}`}
                              value={option.id}
                              checked={isChecked}
                              onChange={() => handleOptionSelect(question.id, option.id)}
                              aria-checked={isChecked}
                              className="mt-1 h-4 w-4 accent-[#5637ca] shrink-0"
                            />
                            <span
                              className={`w-5 h-5 rounded-md text-[10px] font-bold grid place-items-center shrink-0 mt-0.5 border ${
                                isChecked
                                  ? 'bg-[#285137] text-white border-[#285137]'
                                  : 'bg-[#f3effa] text-[#4f32a9] border-[#dfd5f8]'
                              }`}
                              aria-hidden="true"
                            >
                              {letter}
                            </span>
                            <label
                              htmlFor={inputId}
                              className="flex-1 select-none leading-snug cursor-pointer"
                            >
                              {option.text}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#e8e4f1]">
                <span className="text-xs text-[#615d76] font-semibold">
                  {answeredCount} of {totalQuestions} answered
                </span>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={FW_BUTTON}
                >
                  {isSubmitting ? 'Checking...' : 'Submit Quiz'}
                </button>
              </div>
            </form>
          )}
        </div>
      </article>
        </>
      )}
    </div>
  );
}

export default LearningView;

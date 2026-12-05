import React, { useState, useMemo, useEffect, useRef, useContext } from 'react';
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
import { computeTier, loadAuraState, saveAuraState, syncLearningAwards, upgradeLearningAward } from '../aura/auraService';
import type { AuraState } from '../aura/auraTypes';
import { NotificationContext } from '../notifications/NotificationContext';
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
  onNavigateTab?: (tab: string) => void;
}

interface MicroCard {
  id: string;
  icon: string;
  title: string;
  badge: string;
  tone: 'lavender' | 'mint' | 'peach' | 'lime';
  mayaLine: string;
  storyBeat: string;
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
      badge: "Maya's Payday Dilemma",
      tone: 'lavender',
      mayaLine: '"I saved $1,000 for fall tuition! Can I lock in a good rate so the bank cannot cut it on me?"',
      storyBeat:
        'A Certificate of Deposit (CD) seals a set chunk of cash for a fixed term (like 12 months). In return, the bank locks in your APY from day one!',
      takeaway: 'Fixed timer + locked APY = zero rate surprises.',
      tuckSays: 'Tuck says: Think of a CD like a locked time capsule for your tuition cash! 🐕🔒',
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
      badge: 'Growing the Stash',
      tone: 'mint',
      mayaLine: '"Awesome! Should I keep tossing $25 into this same CD every Friday?"',
      storyBeat:
        'Hold up—standard CDs take ONE lump sum upfront. Drop $1,000 in once, and compounding turns 5% APY into $1,050 by maturity!',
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
      badge: 'The Plot Twist',
      tone: 'peach',
      mayaLine: '"Wait—what if my car breaks down and I grab that cash at month 6?"',
      storyBeat:
        'Breaking a CD early triggers an Early Withdrawal Penalty (often 90–180 days of interest). Keep emergency cash outside your CD!',
      takeaway: 'Never lock emergency funds inside a CD.',
      tuckSays: 'Tuck says: Keep rainy-day cash outside your CD so you dodge break penalties! 🛡️',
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
      badge: 'Level-Up Move',
      tone: 'lime',
      mayaLine: '"Got it—tuition only! Is my $1,000 protected if the bank itself goes bust?"',
      storyBeat:
        'FDIC/NCUA insurance covers up to $250,000 per bank. Pro move: split cash into a "CD ladder" (6, 12, 18 mo) so cash unlocks regularly!',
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
      badge: 'Penny Interest Problem',
      tone: 'mint',
      mayaLine: '"My old bank paid $0.01 in interest last month. Where can my rainy-day cash actually grow?"',
      storyBeat:
        'Meet the High-Yield Savings Account (HYSA)! It works like regular savings, except HYSAs often pay ~4%+ APY instead of 0.01%.',
      takeaway: 'Same safe savings, 10x–40x bigger interest payouts.',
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
      badge: 'Secret Revealed',
      tone: 'lavender',
      mayaLine: '"Wait—how can an online bank afford so much more without being sketchy?"',
      storyBeat:
        'Online banks skip expensive marble lobbies and retail branches, passing saved overhead straight to you as higher APY—with full FDIC insurance!',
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
      badge: 'Anytime Access',
      tone: 'peach',
      mayaLine: '"If I need $300 at 2 AM for a flat tire, do I get hit with a break fee?"',
      storyBeat:
        'Zero lock-up penalties! Withdraw cash anytime—just know HYSA rates are variable and float up or down when the Federal Reserve shifts rates.',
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
      badge: 'Inflation Watch',
      tone: 'lime',
      mayaLine: '"So an HYSA is my emergency shield—anything else I need to watch out for?"',
      storyBeat:
        'It carries $250,000 FDIC/NCUA protection for 3–6 months of expenses. Just watch inflation: if prices rise faster than your APY, buying power slips.',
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
      badge: 'Becoming an Owner',
      tone: 'lavender',
      mayaLine: '"Everyone talks about buying shares of brands they love. What am I actually buying?"',
      storyBeat:
        'Buying a share of stock makes you a fractional co-owner of a real company—with a claim on its assets and future profits!',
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
      badge: 'Two Paydays',
      tone: 'mint',
      mayaLine: '"Cool! How does owning a tiny slice actually put money in my pocket?"',
      storyBeat:
        'Two ways: Capital Appreciation (selling shares higher than you bought) and Dividends (cash profit checks mature companies send owners).',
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
      badge: 'The Wild Ride',
      tone: 'peach',
      mayaLine: '"Should I put next month’s rent into one hot tech stock so it doubles fast?"',
      storyBeat:
        'Whoa, pause! Supply and demand move stock prices every second. Putting everything into ONE company risks losing up to 100% if it flops!',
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
      badge: 'Safety Rules',
      tone: 'lime',
      mayaLine: '"Wait—if my stock drops 25%, does government insurance pay me back?"',
      storyBeat:
        'Nope! FDIC covers bank cash, while SIPC ($500k) only protects your brokerage account if the broker fails—market drops are always on you.',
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
      badge: 'The One-Click Shortcut',
      tone: 'lavender',
      mayaLine: '"Picking one winning stock stresses me out! Can I own 500 top companies in one trade?"',
      storyBeat:
        'Enter the ETF! One share of an S&P 500 ETF bundles 500 top U.S. companies into a single trade you can buy right on an exchange.',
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
      badge: 'Shock Absorber',
      tone: 'mint',
      mayaLine: '"If one company in that 500-stock basket goes broke, do I lose everything?"',
      storyBeat:
        'Not even close! The other 499 companies absorb the shock—though broad market dips still move the overall basket up and down.',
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
      badge: 'Live Pricing',
      tone: 'peach',
      mayaLine: '"How is an ETF different from mutual funds that demand $1,000 minimums?"',
      storyBeat:
        'Traditional mutual funds price once a day after 4 PM. ETFs trade live all day on exchanges—starting at just 1 share!',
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
      badge: 'Fee Hack',
      tone: 'lime',
      mayaLine: '"What is the catch—do fund managers mail me a giant bill every month?"',
      storyBeat:
        'No paper bills! An annual "expense ratio" is quietly deducted inside the fund—top index ETFs charge as little as 0.03% ($3/year on $10,000).',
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
      badge: 'Safety Briefing',
      tone: 'peach',
      mayaLine: '"I keep seeing hype about options online! Can I try options in the Trade Lab?"',
      storyBeat:
        'Safety pause! Options carry heavy leverage and fast total-loss risk, so FutureWorth keeps them educational-only—our MVP trades strictly cash stocks & ETFs.',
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
      badge: 'Contract Rules',
      tone: 'lavender',
      mayaLine: '"Okay, what do Call and Put actually mean if someone buys a contract?"',
      storyBeat:
        'One equity option covers 100 shares at a locked strike price. A Call gives the right (not obligation) to BUY; a Put gives the right to SELL.',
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
      badge: 'Melting Ice Cube',
      tone: 'peach',
      mayaLine: '"If I buy a Call option, can I just hold it forever until the stock goes up?"',
      storyBeat:
        'Nope—options expire! You pay an upfront cash "Premium," and "Theta" (time decay) drains contract value every day closer to expiration.',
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
      badge: 'The Verdict',
      tone: 'mint',
      mayaLine: '"Oof, that ticking clock sounds stressful! What happens if the stock misses the deadline?"',
      storyBeat:
        'The contract expires at $0—a 100% loss of your upfront premium. Steady HYSAs, CDs, and broad ETFs win the long game without expiration stress!',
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
      "~$12.33 (90 days of interest on $1,000 at 5%)",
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
    rightFeedback: "Correct! Over 30 years, Fund A grows to ~$37,742 vs. ~$28,717 in Fund B — saving Maya ~$9,025 extra in the low-fee fund!",
    wrongFeedback: "Fees compound against you! Over 30 years at 7%, 0.03% leaves ~$37,742 vs. ~$28,717 at 1.0% — costing ~$9,025 in lost returns.",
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

type TuckMood = 'idle' | 'happy' | 'oops' | 'celebrate';
type LessonStage = 'story' | 'bridge' | 'quiz';

function BridgeToPracticePanel({
  topicId,
  storageScope,
  selected,
  onSelect,
  awardedBridge,
  onAwardBridge,
  onTuckUpdate,
  onTuckMood,
  onBackToStory,
  onBridgeComplete,
}: {
  topicId: string;
  storageScope?: string;
  selected: number | undefined;
  onSelect: (optIdx: number) => void;
  awardedBridge: boolean;
  onAwardBridge: () => void;
  onTuckUpdate: (speech: string) => void;
  onTuckMood: (mood: TuckMood) => void;
  onBackToStory: () => void;
  onBridgeComplete: () => void;
}) {
  const challenge = BRIDGE_CHALLENGES[topicId] || BRIDGE_CHALLENGES['cd-basics'];
  const isCorrect = selected === challenge.correctIndex;

  const handleSelect = (optIdx: number) => {
    if (isCorrect) return; // locked once solved
    onSelect(optIdx);
    const correct = optIdx === challenge.correctIndex;
    if (correct) {
      soundFx.playCoinPing();
      triggerConfetti({ particleCount: 45 });
      onTuckUpdate(challenge.tuckSays);
      onTuckMood('celebrate');
      if (!awardedBridge) {
        onAwardBridge();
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
      onTuckMood('oops');
      onTuckUpdate(`Tuck says: ${challenge.wrongFeedback}`);
    }
  };

  return (
    <div
      key={`bridge-${topicId}`}
      data-testid="bridge-to-practice"
      className="animate-fadeIn fw-panel p-5 sm:p-6 space-y-4 bg-gradient-to-br from-[#f6f3ff] to-[#edf9f0] border-2 border-[#b8f0cc]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="fw-tile fw-lime" aria-hidden="true">🌉</span>
          <div>
            <span className="fw-kicker text-[#1a7a3f]">Stage 2 · Bridge to Practice</span>
            <h4 className="text-lg sm:text-xl font-black text-[#17122e] tracking-tight">
              Maya&apos;s Real-World Challenge · <span className="text-[#1a7a3f]">+50 Aura</span>
            </h4>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToStory}
          className="fw-quiet text-xs"
        >
          ← Back to Story
        </button>
      </div>

      {/* Story Scenario Bubble with Maya */}
      <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white border border-[#dfd5f8] shadow-2xs">
        <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#edd78a] bg-[#272047] shrink-0">
          <img
            src={paydayCover}
            alt="Maya"
            className="w-full h-full object-cover object-[74%_18%] scale-125"
          />
        </div>
        <div className="min-w-0 flex-1 text-sm leading-relaxed">
          <p className="text-[11px] font-black uppercase tracking-wider text-[#8c6700] mb-0.5">
            Maya&apos;s Scenario
          </p>
          <p className="text-[#383354] font-medium">{challenge.scenario}</p>
        </div>
      </div>

      {/* Question */}
      <p className="text-sm sm:text-base font-bold text-[#222038]">{challenge.question}</p>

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
                    ? 'bg-[#e3f3d9] border-[#a7da8f] text-[#285137] animate-scaleUp'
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
          className={`fw-feedback text-sm font-bold animate-fadeIn ${isCorrect ? 'fw-mint' : 'fw-peach'}`}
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
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {isCorrect ? (
            <button
              type="button"
              onClick={onBridgeComplete}
              className="fw-button text-sm w-full sm:w-auto"
            >
              Take Mastery Quiz →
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

function StoryChapterDeck({
  cards,
  activeCardIdx,
  quickCheckSelections,
  quickCheckNotice,
  fontSize,
  onSelectCard,
  onQuickCheck,
  onNextOrFinish,
}: {
  cards: MicroCard[];
  activeCardIdx: number;
  quickCheckSelections: Record<string, number>;
  quickCheckNotice: string | null;
  fontSize: 'normal' | 'large';
  onSelectCard: (idx: number) => void;
  onQuickCheck: (optionIdx: number) => void;
  onNextOrFinish: () => void;
}) {
  const activeCard = cards[activeCardIdx] || cards[0];
  const cardAnswer = quickCheckSelections[activeCard.id];
  const isCardCorrect = cardAnswer === activeCard.quickCheck.correctIndex;
  const answeredTotal = cards.filter(
    (c) => quickCheckSelections[c.id] === c.quickCheck.correctIndex
  ).length;

  return (
    <div className="space-y-4">
      {/* Chapter Step Meter */}
      <div className="fw-step-meter" role="tablist" aria-label="Story Chapters">
        {cards.map((card, idx) => {
          const done = quickCheckSelections[card.id] === card.quickCheck.correctIndex;
          const isCurrent = idx === activeCardIdx;
          return (
            <button
              key={card.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              data-active={idx <= activeCardIdx ? 'true' : undefined}
              onClick={() => onSelectCard(idx)}
              className={`flex-1 text-left border-t-[5px] pt-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer bg-transparent ${
                isCurrent
                  ? 'border-[#5637ca] text-[#4f35a4]'
                  : idx < activeCardIdx
                    ? 'border-[#9e86f3] text-[#4f35a4]'
                    : 'border-[#e6dff4] text-[#615d76] hover:text-[#4f35a4]'
              }`}
            >
              <span>Ch. {idx + 1}: {card.title}</span>
              {done && <span className="ml-1 text-[#1a7a3f]">✓</span>}
            </button>
          );
        })}
      </div>

      {/* Single Bite-Sized Animated Story Chapter Card */}
      <div
        key={activeCard.id}
        className="animate-fadeIn fw-panel p-5 sm:p-6 space-y-4 bg-white border border-[#e8e4f1]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <span
              className={`fw-tile fw-${activeCard.tone} ${isCardCorrect ? 'animate-bounce' : ''}`}
              aria-hidden="true"
            >
              {activeCard.icon}
            </span>
            <div>
              <span className="fw-kicker">
                Chapter {activeCardIdx + 1} of {cards.length} · {activeCard.badge}
              </span>
              <h4 className="text-xl font-black text-[#222038] tracking-tight">
                {activeCard.title}
              </h4>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#f3effa] text-[#4f32a9] tabular-nums">
            {answeredTotal}/{cards.length} Checks Done
          </span>
        </div>

        {/* Maya's Dialogue Bubble */}
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#fffcf2] border border-[#f2e2ab]">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-[#edd78a] bg-[#272047] shrink-0">
            <img
              src={paydayCover}
              alt="Maya"
              className="w-full h-full object-cover object-[74%_18%] scale-125"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#8c6700]">
              Maya asks
            </p>
            <p className={`text-[#222038] font-semibold leading-snug ${fontSize === 'large' ? 'text-base' : 'text-sm'}`}>
              {activeCard.mayaLine}
            </p>
          </div>
        </div>

        {/* Coach Tuck's Crisp Story Beat */}
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#faf8ff] border border-[#e8e4f1]">
          <div className="w-10 h-10 rounded-full bg-white border border-[#dfd5f8] grid place-items-center p-1 shrink-0">
            <Tuck className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#5637ca]">
              Coach Tuck explains
            </p>
            <p className={`text-[#383354] leading-relaxed ${fontSize === 'large' ? 'text-lg' : 'text-base'}`}>
              {activeCard.storyBeat}
            </p>
          </div>
        </div>

        {/* Key Takeaway Pill */}
        <div className="fw-feedback fw-lavender text-sm font-semibold flex items-center gap-2 !my-0">
          <span aria-hidden="true">🎯</span>
          <span>Takeaway: {activeCard.takeaway}</span>
        </div>

        {/* 1-Tap Quick Check */}
        <div className="pt-2 border-t border-[#f0ecf8]">
          {quickCheckNotice && (
            <div
              role="status"
              data-testid="quick-check-notice"
              className="fw-feedback fw-peach text-xs font-bold mb-2.5 animate-scaleUp"
            >
              ⚠️ {quickCheckNotice}
            </div>
          )}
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
                  onClick={() => onQuickCheck(optIdx)}
                  className={`p-3.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    chosen
                      ? isRightOpt
                        ? 'bg-[#e3f3d9] border-[#a7da8f] text-[#285137] animate-scaleUp'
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
              className={`fw-feedback mt-2.5 text-xs font-bold animate-fadeIn ${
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
            onClick={() => onSelectCard(Math.max(0, activeCardIdx - 1))}
            className="fw-quiet text-xs"
          >
            ← Previous
          </button>

          <button
            type="button"
            onClick={onNextOrFinish}
            className="fw-button text-xs"
          >
            {activeCardIdx === cards.length - 1 ? 'Finish Story Cards 🎉' : 'Next Chapter →'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuraBreakdownItem {
  id: string;
  label: string;
  amount: number;
}

interface QuizAuraBreakdown {
  items: AuraBreakdownItem[];
  totalAdded: number;
  beforePoints: number;
  afterPoints: number;
  comboBadgeText?: string;
}

function computeQuizComboStreak(
  questions: Quiz['questions'],
  feedback: QuizAttemptResponse['feedback']
): { maxStreak: number; bonusAura: number; totalQuestions: number } {
  const feedbackById = new Map(feedback.map((f) => [f.question_id, f.correct]));
  let current = 0;
  let maxStreak = 0;
  for (const q of questions) {
    if (feedbackById.get(q.id)) {
      current += 1;
      if (current > maxStreak) {
        maxStreak = current;
      }
    } else {
      current = 0;
    }
  }
  const bonusAura =
    maxStreak >= 4 ? 100 : maxStreak === 3 ? 50 : maxStreak === 2 ? 25 : 0;
  return { maxStreak, bonusAura, totalQuestions: questions.length };
}

/**
 * Computes an itemized breakdown of all Aura gained during a quiz pass
 * so the listed items always sum cleanly to `afterAura.points - beforeAura.points`.
 */
function computeQuizAuraBreakdown(
  beforeAura: AuraState,
  afterAura: AuraState,
  topicId: string,
  comboInfo?: { maxStreak: number; totalQuestions: number }
): QuizAuraBreakdown {
  const totalAdded = Math.max(0, afterAura.points - beforeAura.points);
  const items: AuraBreakdownItem[] = [];

  const quizAwardKey = `lesson-quiz:${topicId}`;
  const hadQuizAward = Object.prototype.hasOwnProperty.call(
    beforeAura.learningAwards ?? {},
    quizAwardKey
  );
  const baseQuizAward = afterAura.learningAwards?.[quizAwardKey] ?? 0;
  if (!hadQuizAward && baseQuizAward > 0) {
    items.push({
      id: 'quiz-base',
      label: 'Base Quiz Mastery',
      amount: baseQuizAward,
    });
  }

  const comboAwardKey = `lesson-combo:${topicId}`;
  const beforeComboAward = beforeAura.learningAwards?.[comboAwardKey] ?? 0;
  const afterComboAward = afterAura.learningAwards?.[comboAwardKey] ?? 0;
  const comboDelta = Math.max(0, afterComboAward - beforeComboAward);
  let comboBadgeText: string | undefined;
  if (comboDelta > 0) {
    const streakNum =
      comboInfo?.maxStreak ?? (afterComboAward >= 100 ? 4 : afterComboAward >= 50 ? 3 : 2);
    const totalNum = comboInfo?.totalQuestions ?? 4;
    const isUpgrade = beforeComboAward > 0;
    const label = isUpgrade
      ? `🔥 Quiz Hot Streak Combo Upgrade (${streakNum}/${totalNum})`
      : `🔥 Quiz Hot Streak Combo (${streakNum}/${totalNum})`;
    comboBadgeText = `${label}: +${comboDelta} Aura`;
    items.push({
      id: 'quiz-combo',
      label,
      amount: comboDelta,
    });
  }

  const masteryChestKey = 'learning-mastery-chest';
  const hadMasteryChest = Object.prototype.hasOwnProperty.call(
    beforeAura.learningAwards ?? {},
    masteryChestKey
  );
  const masteryChestAward = afterAura.learningAwards?.[masteryChestKey] ?? 0;
  if (!hadMasteryChest && masteryChestAward > 0) {
    items.push({
      id: 'mastery-chest',
      label: '👑 Mastery Crown Chest (5/5 Units)',
      amount: masteryChestAward,
    });
  }

  const multiplier = beforeAura.multiplier || 1;
  let multiplierBonusTotal = 0;

  for (const afterQuest of afterAura.quests) {
    const beforeQuest = beforeAura.quests.find((q) => q.id === afterQuest.id);
    if (!beforeQuest?.completed && afterQuest.completed) {
      const earnedWithMultiplier = Math.round(afterQuest.rewardAura * multiplier);
      const baseQuestAmount = Math.min(afterQuest.rewardAura, earnedWithMultiplier);
      const multiplierExtra = Math.max(0, earnedWithMultiplier - baseQuestAmount);
      items.push({
        id: `quest:${afterQuest.id}`,
        label: `Quest Unlocked ("${afterQuest.title}")`,
        amount: baseQuestAmount,
      });
      multiplierBonusTotal += multiplierExtra;
    }
  }

  for (const afterBadge of afterAura.badges) {
    const beforeBadge = beforeAura.badges.find((b) => b.id === afterBadge.id);
    if (!beforeBadge?.unlocked && afterBadge.unlocked && afterBadge.auraBonus > 0) {
      items.push({
        id: `badge:${afterBadge.id}`,
        label: `Badge Unlocked ("${afterBadge.title}")`,
        amount: afterBadge.auraBonus,
      });
    }
  }

  if (multiplierBonusTotal > 0) {
    items.push({
      id: 'streak-multiplier',
      label: `Streak Multiplier Bonus (${multiplier}×)`,
      amount: multiplierBonusTotal,
    });
  }

  const itemizedSum = items.reduce((sum, item) => sum + item.amount, 0);
  const remainder = totalAdded - itemizedSum;
  if (remainder > 0) {
    items.push({
      id: 'bonus-other',
      label: 'Bonus Aura',
      amount: remainder,
    });
  }

  return {
    items,
    totalAdded,
    beforePoints: beforeAura.points,
    afterPoints: afterAura.points,
    comboBadgeText,
  };
}

export function LearningView({
  apiClient = defaultApiClient,
  useInternalScoring,
  initialTopicId,
  storageScope,
  quizzes = QUIZZES,
  serverAnswerKeys = SERVER_ANSWER_KEYS,
  onProgressUpdate,
  onNavigateTab,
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

  // Focused 3-stage story player state
  const [activeStage, setActiveStage] = useState<LessonStage>('story');
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [quickCheckSelections, setQuickCheckSelections] = useState<Record<string, number>>({});
  const [quickCheckNotice, setQuickCheckNotice] = useState<string | null>(null);
  const [bridgeSelected, setBridgeSelected] = useState<number | undefined>(undefined);
  const [bridgeAwarded, setBridgeAwarded] = useState<boolean>(false);
  const [showReferenceNotes, setShowReferenceNotes] = useState<boolean>(false);

  // Tuck live speech reaction & mood animation
  const [tuckSpeechOverride, setTuckSpeechOverride] = useState<string | null>(null);
  const [tuckMood, setTuckMood] = useState<TuckMood>('idle');

  // Hint expansion tracking per question id
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});

  // Boss stage gate & Aura state sync
  const [auraState, setAuraState] = useState<AuraState>(() => loadAuraState(storageScope));
  const [showBossUnlockCard, setShowBossUnlockCard] = useState<boolean>(false);
  const [bossUnlockNotice, setBossUnlockNotice] = useState<string | null>(null);

  useEffect(() => {
    setAuraState(loadAuraState(storageScope));
    if (typeof window === 'undefined') return;
    const handleStorage = () => {
      setAuraState(loadAuraState(storageScope));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storageScope]);

  // Active quiz state for current topic
  const [activeQuizIdx, setActiveQuizIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [attemptResult, setAttemptResult] = useState<QuizAttemptResponse | null>(null);
  const [quizAuraBreakdown, setQuizAuraBreakdown] = useState<QuizAuraBreakdown | null>(null);
  const notificationCtx = useContext(NotificationContext);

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

  const conceptStorageKey = storageScope ? `concepts:${storageScope}:${normalizedSelectedId}` : undefined;
  const [, setConceptProgress] = useStoredPractice<ConceptProgress>(conceptStorageKey, () => (
    (conceptStorageKey && readPractice(conceptStorageKey, isConceptProgress)) || { understoodMap: {}, checkList: [false, false, false] }
  ));

  const storyCards = TOPIC_MICRO_CARDS[normalizedSelectedId] || TOPIC_MICRO_CARDS['cd-basics'];
  const answeredCardsCount = storyCards.filter(
    (c) => quickCheckSelections[c.id] === c.quickCheck.correctIndex
  ).length;
  const storyCompleted = answeredCardsCount === storyCards.length;
  const bridgeChallenge = BRIDGE_CHALLENGES[normalizedSelectedId] || BRIDGE_CHALLENGES['cd-basics'];
  const bridgeCompleted = bridgeSelected === bridgeChallenge.correctIndex;

  const completedCount = LESSON_SUMMARIES.filter((t) => progressMap[t.id]?.completed).length;
  const allUnitsMastered = completedCount === LESSON_SUMMARIES.length;
  const masteryChestClaimed = Object.prototype.hasOwnProperty.call(
    auraState.learningAwards ?? {},
    'learning-mastery-chest'
  );
  const initialNormalizedTopic = initialTopicId ? normalizeTopicId(initialTopicId) : null;
  const isOptionsUnlocked =
    initialNormalizedTopic === 'options-intro' ||
    Boolean(progressMap['stock-basics']?.completed) ||
    Boolean(progressMap['etf-basics']?.completed) ||
    Boolean(auraState.learningAwards?.['unlock-early:options-intro']);

  useEffect(() => {
    if (!allUnitsMastered) return;
    const currentAura = loadAuraState(storageScope);
    const awarded = syncLearningAwards(
      currentAura,
      { 'learning-mastery-chest': 300 },
      storageScope
    );
    if (awarded !== currentAura) {
      setAuraState(awarded);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage'));
      }
    }
  }, [allUnitsMastered, storageScope]);

  const girlMission = GIRL_MISSIONS[normalizedSelectedId] || GIRL_MISSIONS['cd-basics'];
  const defaultTuckLine =
    (storyCards[0]?.tuckSays) ||
    'Tuck says: Think of a CD like a time capsule for your money! 🐕🔒';
  const activeTuckSpeech = tuckSpeechOverride || defaultTuckLine;
  const fullGuideSections = useMemo(() => parseLessonMarkdown(activeLesson.body), [activeLesson.body]);

  // Handle switching topic
  const handleSelectTopic = (topicId: string) => {
    const nextTopic = normalizeTopicId(topicId);
    soundFx.playTactileClick();
    setShowBossUnlockCard(false);
    setBossUnlockNotice(null);
    setSelectedTopicId(nextTopic);
    setActiveStage('story');
    setActiveCardIdx(0);
    setQuickCheckSelections({});
    setQuickCheckNotice(null);
    setBridgeSelected(undefined);
    setBridgeAwarded(false);
    setShowReferenceNotes(false);
    setTuckMood('idle');
    setActiveQuizIdx(0);
    setSelectedAnswers({});
    setValidationError(null);
    setAttemptResult(null);
    setQuizAuraBreakdown(null);
    setOpenHints({});
    setTuckSpeechOverride(null);
  };

  const handleUnlockOptionsEarly = () => {
    const currentAura = loadAuraState(storageScope);
    if (currentAura.points < 150) {
      soundFx.playFailureBuzzer();
      setBossUnlockNotice(
        `You need ${(150 - currentAura.points).toLocaleString()} more Aura to unlock early (current balance: ${currentAura.points.toLocaleString()} Aura). Pass Stocks/ETFs or answer Quick Checks!`
      );
      return;
    }

    const nextPoints = currentAura.points - 150;
    const tierInfo = computeTier(nextPoints);
    const updatedState: AuraState = {
      ...currentAura,
      points: nextPoints,
      tier: tierInfo.tier,
      level: tierInfo.level,
      nextTierPoints: tierInfo.nextTierPoints,
      learningAwards: {
        ...(currentAura.learningAwards ?? {}),
        'unlock-early:options-intro': 1,
      },
    };
    saveAuraState(updatedState, storageScope);
    setAuraState(updatedState);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage'));
    }
    soundFx.playLevelUpChime();
    triggerConfetti({ particleCount: 80 });
    handleSelectTopic('options-intro');
    setTuckMood('celebrate');
    setTuckSpeechOverride(
      'Tuck says: Boss Stage unlocked early! Welcome to the Options Primer! ⏳🔓'
    );
  };

  const handleSelectCard = (idx: number) => {
    soundFx.playMysteryCardFlip();
    setQuickCheckNotice(null);
    setActiveCardIdx(idx);
    setTuckMood('idle');
    const nextCard = storyCards[idx];
    if (nextCard) {
      setTuckSpeechOverride(nextCard.tuckSays);
    }
  };

  const handleQuickCheck = (optionIdx: number) => {
    const activeCard = storyCards[activeCardIdx] || storyCards[0];
    setQuickCheckNotice(null);
    setQuickCheckSelections((prev) => ({ ...prev, [activeCard.id]: optionIdx }));
    const correct = optionIdx === activeCard.quickCheck.correctIndex;
    if (correct) {
      soundFx.playCoinPing();
      setTuckMood('happy');
      setTuckSpeechOverride(`Tuck says: ${activeCard.quickCheck.rightFeedback} 🌟`);
      setConceptProgress((prev) => ({
        ...prev,
        understoodMap: { ...prev.understoodMap, [activeCardIdx]: true },
      }));

      // Award +25 Aura for answering this card's quick check correctly (once per card)
      const currentAura = loadAuraState(storageScope);
      const awarded = syncLearningAwards(
        currentAura,
        { [`lesson-card:${normalizedSelectedId}:${activeCard.id}`]: 25 },
        storageScope
      );
      if (awarded !== currentAura && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage'));
      }
    } else {
      soundFx.playFailureBuzzer();
      setTuckMood('oops');
      setTuckSpeechOverride(`Tuck says: ${activeCard.quickCheck.wrongFeedback}`);
    }
  };

  const handleNextOrFinishStory = () => {
    const activeCard = storyCards[activeCardIdx] || storyCards[0];
    const activeSelection = quickCheckSelections[activeCard.id];
    const isCurrentWrong =
      activeSelection !== undefined && activeSelection !== activeCard.quickCheck.correctIndex;

    if (isCurrentWrong) {
      soundFx.playFailureBuzzer();
      setTuckMood('oops');
      setQuickCheckNotice('Pick the right option (↺ Try other) so it clicks before moving on!');
      setTuckSpeechOverride(`Tuck says: ${activeCard.quickCheck.wrongFeedback}`);
      return;
    }

    if (activeSelection === activeCard.quickCheck.correctIndex) {
      setConceptProgress((prev) => ({
        ...prev,
        understoodMap: { ...prev.understoodMap, [activeCardIdx]: true },
      }));
    }

    if (activeCardIdx < storyCards.length - 1) {
      const nextIdx = activeCardIdx + 1;
      soundFx.playMysteryCardFlip();
      setQuickCheckNotice(null);
      setActiveCardIdx(nextIdx);
      setTuckMood('idle');
      setTuckSpeechOverride(storyCards[nextIdx].tuckSays);
      return;
    }

    const firstIncompleteIdx = storyCards.findIndex(
      (c) => quickCheckSelections[c.id] !== c.quickCheck.correctIndex
    );
    if (firstIncompleteIdx !== -1) {
      const incompleteCard = storyCards[firstIncompleteIdx];
      const remainingCount = storyCards.filter(
        (c) => quickCheckSelections[c.id] !== c.quickCheck.correctIndex
      ).length;
      const wasWrong = quickCheckSelections[incompleteCard.id] !== undefined;
      soundFx.playFailureBuzzer();
      setActiveCardIdx(firstIncompleteIdx);
      setTuckMood('oops');
      setQuickCheckNotice(
        wasWrong
          ? 'Pick the right option (↺ Try other) so it clicks before moving on!'
          : `Answer this Quick Check first so we know you've got it! (${remainingCount} remaining)`
      );
      setTuckSpeechOverride(
        wasWrong
          ? `Tuck says: ${incompleteCard.quickCheck.wrongFeedback}`
          : `Tuck says: Almost there! Answer the Quick Check on Chapter ${firstIncompleteIdx + 1} before finishing! 🐾`
      );
      return;
    }

    soundFx.playSuccessChord();
    triggerConfetti({ particleCount: 70 });
    setQuickCheckNotice(null);
    setTuckMood('celebrate');
    setTuckSpeechOverride(
      'Tuck says: Story chapters complete! Now help Maya solve the real-world challenge! 🌉'
    );
    setActiveStage('bridge');
  };

  const switchStage = (stage: LessonStage) => {
    if (stage === 'bridge' && !storyCompleted) return;
    soundFx.playTactileClick();
    setActiveStage(stage);
    if (stage === 'quiz') {
      setTuckMood('idle');
      quizHeading.current?.focus({ preventScroll: true });
    }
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
      const firstUnansweredIdx = activeQuiz.questions.findIndex((q) => !selectedAnswers[q.id]);
      if (firstUnansweredIdx !== -1) {
        setActiveQuizIdx(firstUnansweredIdx);
      }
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
        setTuckMood('celebrate');
        const willCompleteAllUnits = LESSON_SUMMARIES.every((topic) =>
          topic.id === normalizedSelectedId ? true : Boolean(progressMap[topic.id]?.completed)
        );
        const { maxStreak, bonusAura: comboBonus, totalQuestions: quizTotal } =
          computeQuizComboStreak(activeQuiz.questions, response.feedback);
        const awardsToSync: Record<string, number> = {
          [`lesson-quiz:${normalizedSelectedId}`]: 150,
        };
        if (willCompleteAllUnits) {
          awardsToSync['learning-mastery-chest'] = 300;
        }

        const beforeAura = loadAuraState(storageScope);
        let awarded = syncLearningAwards(beforeAura, awardsToSync, storageScope);
        if (comboBonus > 0) {
          awarded = upgradeLearningAward(
            awarded,
            `lesson-combo:${normalizedSelectedId}`,
            comboBonus,
            storageScope
          );
        }
        questTracker.recordQuiz(newScoreNum, storageScope);
        const afterAura = loadAuraState(storageScope);
        setAuraState(afterAura);
        if (
          (awarded !== beforeAura || afterAura.points !== beforeAura.points) &&
          typeof window !== 'undefined'
        ) {
          window.dispatchEvent(new Event('storage'));
        }
        const breakdown = computeQuizAuraBreakdown(beforeAura, afterAura, normalizedSelectedId, {
          maxStreak,
          totalQuestions: quizTotal,
        });
        setQuizAuraBreakdown(breakdown);

        if (breakdown.totalAdded > 0) {
          const summaryNote =
            breakdown.items.length > 1
              ? ` (+${breakdown.totalAdded.toLocaleString()} total Aura with unlocked bonuses!)`
              : ` (+${breakdown.totalAdded.toLocaleString()} Aura)`;
          setTuckSpeechOverride(
            `Tuck says: YES!! ${response.score_pct}% mastery${summaryNote} You totally nailed this! 🎉🏆`
          );
          notificationCtx?.notify({
            type: 'success',
            title: `+${breakdown.totalAdded.toLocaleString()} Aura Earned`,
            message: breakdown.items
              .map((item) => `${item.label}: +${item.amount.toLocaleString()}`)
              .join(' • '),
          });
        } else {
          setTuckSpeechOverride(
            `Tuck says: YES!! ${response.score_pct}% mastery — quiz mastery already claimed! 🎉🏆`
          );
        }
      } else {
        soundFx.playFailureBuzzer();
        setTuckMood('oops');
        setQuizAuraBreakdown(null);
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
    setActiveQuizIdx(0);
    setSelectedAnswers({});
    setValidationError(null);
    setAttemptResult(null);
    setQuizAuraBreakdown(null);
    setTuckMood('idle');
    setTuckSpeechOverride('Tuck says: Fresh start! Take your time and trust what you learned! 🐾');
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const totalQuestions = activeQuiz.questions.length;
  const safeQuizIdx = Math.min(activeQuizIdx, Math.max(0, totalQuestions - 1));
  const currentQuizQuestion = activeQuiz.questions[safeQuizIdx];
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

      {/* Mastery Crown Chest Progress Indicator */}
      <div
        data-testid="mastery-crown-chest"
        className={`fw-panel px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          masteryChestClaimed || allUnitsMastered
            ? 'bg-gradient-to-r from-[#fffbeb] to-[#f4fde8] border-[#d6c26b]'
            : 'bg-[#faf8ff] border-[#dfd5f8]'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`w-9 h-9 rounded-xl grid place-items-center text-lg shrink-0 ${
              masteryChestClaimed || allUnitsMastered
                ? 'bg-[#fef3c7] border border-[#f59e0b]'
                : 'bg-[#eee6ff] border border-[#d5c6f7]'
            }`}
            aria-hidden="true"
          >
            👑
          </span>
          <div>
            <p className="text-xs sm:text-sm font-black text-[#17122e]">
              {masteryChestClaimed || allUnitsMastered
                ? `👑 ${completedCount} / ${LESSON_SUMMARIES.length} Units Mastered · +300 Mastery Chest Claimed! ✓`
                : `${completedCount} / ${LESSON_SUMMARIES.length} Units Mastered -> +300 Mastery Chest!`}
            </p>
            <p className="text-[11px] text-[#615d76]">
              {masteryChestClaimed || allUnitsMastered
                ? 'All 5 curriculum quizzes passed — bonus +300 Aura unlocked!'
                : 'Pass all 5 unit quizzes (80%+) to unlock the +300 Aura Mastery Crown Chest.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:min-w-[190px]">
          <div
            className="flex-1 h-2.5 rounded-full bg-[#e8e4f1] overflow-hidden"
            role="progressbar"
            aria-label="Mastery Crown Chest progress"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={LESSON_SUMMARIES.length}
          >
            <div
              className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-[#7c5bea] to-[#1a7a3f]"
              style={{ width: `${Math.round((completedCount / LESSON_SUMMARIES.length) * 100)}%` }}
            />
          </div>
          <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] border border-[#fcd34d] tabular-nums shrink-0">
            {masteryChestClaimed || allUnitsMastered ? '✓ +300 Aura' : '+300 Aura'}
          </span>
        </div>
      </div>

      {/* Mission Grid: 5 Topics matching the 3-column Mission Map */}
      <nav aria-label="Topics Navigation">
        <ol className="fw-mission-grid" role="list">
          {LESSON_SUMMARIES.map((topic: LessonSummary, idx: number) => {
            const isLockedBoss = topic.id === 'options-intro' && !isOptionsUnlocked;
            const isSelected =
              !showBossUnlockCard && selectedTopicId !== null && topic.id === normalizedSelectedId;
            const isBossOpen = isLockedBoss && showBossUnlockCard;
            const isDone = progressMap[topic.id]?.completed;
            const visual = TOPIC_VISUALS[topic.id] || { icon: '◈', tone: 'fw-lavender' };

            return (
              <li key={topic.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (isLockedBoss) {
                      soundFx.playTactileClick();
                      setBossUnlockNotice(null);
                      setShowBossUnlockCard(true);
                      return;
                    }
                    handleSelectTopic(topic.id);
                    topicHeading.current?.focus({ preventScroll: true });
                    topicHeading.current?.scrollIntoView?.({ block: 'center' });
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                  data-locked={isLockedBoss ? 'true' : undefined}
                  className={`fw-panel fw-mission-tile transition-all ${
                    isSelected || isBossOpen
                      ? 'ring-2 ring-[#7c5bea] shadow-sm bg-[#faf8ff]'
                      : isLockedBoss
                        ? 'bg-[#faf7ff] border-[#d8cdf5]'
                        : ''
                  }`}
                >
                  <span className={`fw-tile ${visual.tone}`} aria-hidden="true">
                    {isLockedBoss ? '🔒' : visual.icon}
                  </span>
                  <span className="fw-mission-copy">
                    <small>
                      Unit {idx + 1} · {topic.topic}
                      {isLockedBoss ? ' · Boss Stage' : ''}
                    </small>
                    <strong>{topic.title}</strong>
                  </span>
                  <span
                    className="fw-mission-indicator"
                    aria-label={
                      isLockedBoss
                        ? 'Locked Boss Stage'
                        : isDone
                          ? 'Completed'
                          : isSelected
                            ? 'Active'
                            : undefined
                    }
                  >
                    {isLockedBoss ? '🔒' : isDone ? '✓' : <span aria-hidden="true">▶</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {showBossUnlockCard && !isOptionsUnlocked ? (
        <section
          data-testid="boss-stage-unlock-card"
          aria-label="Boss Stage Unlock Gate"
          className="animate-fadeIn fw-panel p-6 sm:p-8 space-y-5 bg-gradient-to-br from-[#faf7ff] via-[#fffdf7] to-[#f4effe] border-2 border-[#c8b6f7]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="fw-tile fw-peach text-2xl" aria-hidden="true">🔒</span>
              <div>
                <span className="fw-kicker text-[#5637ca]">Unit 5 · Boss Stage</span>
                <h2 className="text-xl sm:text-2xl font-black text-[#17122e] tracking-tight">
                  Options Primer (Educational Only)
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playTactileClick();
                setShowBossUnlockCard(false);
                setBossUnlockNotice(null);
              }}
              className="fw-quiet text-xs"
            >
              ← Back
            </button>
          </div>

          <p className="text-sm sm:text-base font-bold text-[#222038] leading-relaxed">
            🔒 Boss Stage Locked — Pass Introduction to Stocks or ETFs to unlock Free, OR unlock early for 150 Aura!
          </p>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-[#dfd5f8]">
            <div className="w-10 h-10 rounded-full bg-[#faf8ff] border border-[#dfd5f8] grid place-items-center p-1 shrink-0">
              <Tuck className="w-full h-full object-contain" />
            </div>
            <p className="text-xs sm:text-sm text-[#4b4563] font-medium">
              Options are advanced derivatives! Master <strong>Stocks</strong> or <strong>ETFs</strong> first to unlock this Boss Stage for free — or spend <strong>150 Aura</strong> from your balance ({auraState.points.toLocaleString()} Aura available) for instant early access.
            </p>
          </div>

          {bossUnlockNotice && (
            <div
              role="status"
              data-testid="boss-unlock-notice"
              className="fw-feedback fw-peach text-xs font-bold animate-scaleUp"
            >
              ⚠️ {bossUnlockNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                handleSelectTopic('stock-basics');
                topicHeading.current?.focus({ preventScroll: true });
                topicHeading.current?.scrollIntoView?.({ block: 'center' });
              }}
              className={FW_QUIET}
            >
              📈 Jump to Stocks
            </button>
            <button
              type="button"
              onClick={handleUnlockOptionsEarly}
              className={FW_BUTTON}
            >
              ⚡ Unlock Early (150 Aura)
            </button>
          </div>
        </section>
      ) : !selectedTopicId ? (
        <section
          aria-label="Topic Selection Guide"
          className="fw-panel p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-5 bg-gradient-to-r from-[#faf8ff] to-[#f4fde8]"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-[#dfd5f8] grid place-items-center p-2 shrink-0">
            <Tuck className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <span className="fw-kicker !text-xs text-[#5637ca]">Interactive Story Units</span>
            <h2 className="text-xl sm:text-2xl font-black text-[#222038] tracking-tight mt-0.5">
              Pick a topic above to begin
            </h2>
            <p className="text-xs sm:text-sm text-[#4b4563] leading-relaxed mt-1 max-w-2xl">
              Select any unit above to jump into Maya &amp; Coach Tuck&apos;s interactive 4-chapter story, solve a real-world challenge for <strong>+50 Aura</strong>, and ace the mastery quiz for <strong>+150 Aura</strong>!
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
              Unit {LESSON_SUMMARIES.findIndex((s) => s.id === normalizedSelectedId) + 1} of {LESSON_SUMMARIES.length} · {activeLesson.title}
            </span>
          </div>

          {/* Focused 3-Stage Story Player */}
          <article key={normalizedSelectedId} className="fw-panel fw-player-card space-y-5 animate-fadeIn">
            {/* Compact Header + Title */}
            <div className="space-y-3 border-b border-[#e8e4f1] pb-4">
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
                  onClick={() => {
                    soundFx.playTactileClick();
                    setFontSize((f) => (f === 'normal' ? 'large' : 'normal'));
                  }}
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

              {/* Compact Cohesive Maya & Tuck Companion Strip */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <section
                  aria-label="Maya Mission Challenge"
                  className="rounded-xl border border-[#f2e2ab] bg-[#fffcf2] px-3.5 py-2.5 flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-[#edd78a] bg-[#272047] shrink-0">
                    <img
                      src={paydayCover}
                      alt="Maya introducing the mission challenge"
                      className="w-full h-full object-cover object-[74%_18%] scale-125"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#8c6700]">
                      🎯 {girlMission.title}
                    </p>
                    <p className="text-xs font-semibold text-[#222038] leading-snug line-clamp-2">
                      &ldquo;{girlMission.challenge}&rdquo;
                    </p>
                  </div>
                </section>

                <section
                  aria-label="Tuck's Study Companion"
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                    tuckMood === 'happy' || tuckMood === 'celebrate'
                      ? 'border-[#a7da8f] bg-[#f4fde8]'
                      : tuckMood === 'oops'
                        ? 'border-[#f5cdb2] bg-[#fff5ee]'
                        : 'border-[#dfd5f8] bg-[#faf8ff]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full bg-white border border-[#dfd5f8] grid place-items-center p-1 shrink-0 ${
                      tuckMood === 'happy' || tuckMood === 'celebrate' ? 'animate-bounce' : ''
                    }`}
                  >
                    <Tuck className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#5637ca]">
                      🐾 Coach Tuck
                    </p>
                    <p className="text-xs font-semibold text-[#222038] leading-snug">
                      {activeTuckSpeech}
                    </p>
                  </div>
                </section>
              </div>

              {/* 3-Stage Stepper Tabs */}
              <nav aria-label="Lesson Progress Steps" className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#f3effa]">
                <button
                  type="button"
                  aria-current={activeStage === 'story' ? 'step' : undefined}
                  onClick={() => switchStage('story')}
                  className={`py-2 px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer select-none ${
                    activeStage === 'story'
                      ? 'bg-[#272047] text-[#dbfb84] shadow-2xs'
                      : 'bg-white hover:bg-[#faf8ff] text-[#222038] border border-[#e8e4f1]'
                  }`}
                >
                  <span>📖 Step 1: Story</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                      storyCompleted
                        ? 'bg-[#e3f3d9] text-[#1a7a3f]'
                        : activeStage === 'story'
                          ? 'bg-white/15 text-[#dbfb84]'
                          : 'bg-[#eee6ff] text-[#4f32a9]'
                    }`}
                  >
                    {storyCompleted ? '✓' : `${answeredCardsCount}/${storyCards.length}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!storyCompleted}
                  aria-current={activeStage === 'bridge' ? 'step' : undefined}
                  title={storyCompleted ? 'Apply what you learned' : 'Answer all 4 Quick Checks to unlock'}
                  onClick={() => switchStage('bridge')}
                  className={`py-2 px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all select-none ${
                    !storyCompleted
                      ? 'bg-[#f8f6fc] text-[#8b86a3] border border-[#e8e4f1] cursor-not-allowed opacity-75'
                      : activeStage === 'bridge'
                        ? 'bg-[#272047] text-[#dbfb84] shadow-2xs cursor-pointer'
                        : 'bg-white hover:bg-[#f6f3ff] text-[#1a7a3f] border border-[#e8e4f1] cursor-pointer'
                  }`}
                >
                  <span>{storyCompleted ? '🌉' : '🔒'} Step 2: Apply</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#e3f3d9] text-[#1a7a3f] font-black">
                    {bridgeCompleted ? '✓ +50' : '+50 Aura'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-current={activeStage === 'quiz' ? 'step' : undefined}
                  onClick={() => switchStage('quiz')}
                  className={`py-2 px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer select-none ${
                    activeStage === 'quiz'
                      ? 'bg-[#272047] text-[#dbfb84] shadow-2xs'
                      : 'bg-white hover:bg-[#f6f3ff] text-[#4f32a9] border border-[#e8e4f1]'
                  }`}
                >
                  <span>🎯 Step 3: Quiz</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#dbfb84] text-[#272047] font-black">
                    {activeProgress.completed ? '✓ Passed' : '+150 Aura'}
                  </span>
                </button>
              </nav>
            </div>

            {/* STAGE 1: Interactive Story Chapter Deck */}
            {activeStage === 'story' && (
              <StoryChapterDeck
                cards={storyCards}
                activeCardIdx={activeCardIdx}
                quickCheckSelections={quickCheckSelections}
                quickCheckNotice={quickCheckNotice}
                fontSize={fontSize}
                onSelectCard={handleSelectCard}
                onQuickCheck={handleQuickCheck}
                onNextOrFinish={handleNextOrFinishStory}
              />
            )}

            {/* STAGE 2: Bridge to Practice */}
            {activeStage === 'bridge' && (
              <BridgeToPracticePanel
                topicId={normalizedSelectedId}
                storageScope={storageScope}
                selected={bridgeSelected}
                onSelect={setBridgeSelected}
                awardedBridge={bridgeAwarded}
                onAwardBridge={() => setBridgeAwarded(true)}
                onTuckUpdate={(speech) => setTuckSpeechOverride(speech)}
                onTuckMood={setTuckMood}
                onBackToStory={() => switchStage('story')}
                onBridgeComplete={() => {
                  soundFx.playTactileClick();
                  setTuckMood('idle');
                  setTuckSpeechOverride('Tuck says: Challenge cleared! Now ace the Mastery Quiz for +150 Aura! 🎉');
                  setActiveStage('quiz');
                }}
              />
            )}

            {/* STAGE 3: Knowledge Check Quiz */}
            {activeStage === 'quiz' && (
              <div key={`quiz-${normalizedSelectedId}`} className="animate-fadeIn space-y-5">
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

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="quiz-combo-potential"
                        className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#fff4e5] border border-[#ffd8a8] text-[#9c4221]"
                      >
                        🔥 Combo Bonus Potential:{' '}
                        {attemptResult
                          ? quizAuraBreakdown?.comboBadgeText || '2x +25 · 3x +50 · 4/4 +100 Aura'
                          : answeredCount === 0
                            ? 'Up to +100 Aura (2x +25 · 3x +50 · 4/4 +100)'
                            : answeredCount === 1
                              ? '1/4 Answered · Up to +100 Aura'
                              : answeredCount === 2
                                ? '2+ Streak Eligible (+25 to +100 Aura)'
                                : answeredCount === 3
                                  ? '3+ Streak Eligible (+50 to +100 Aura)'
                                  : '4/4 Flawless Eligible (+100 Aura!)'}
                      </span>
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
                                  {quizAuraBreakdown
                                    ? quizAuraBreakdown.totalAdded > 0
                                      ? `+${quizAuraBreakdown.totalAdded.toLocaleString()} Aura!`
                                      : 'Mastery Verified (+0 Aura)'
                                    : '+150 Aura!'}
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

                      {attemptResult.passed && quizAuraBreakdown && quizAuraBreakdown.totalAdded > 0 && (
                        <div
                          data-testid="quiz-aura-breakdown"
                          className="rounded-xl border border-[#a7da8f] bg-white p-4 space-y-2.5 text-[#222038]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-[#285137]">
                              ✨ Itemized Aura Breakdown
                            </span>
                            <span className="text-xs font-semibold text-[#615d76] tabular-nums">
                              Balance: {quizAuraBreakdown.beforePoints.toLocaleString()} →{' '}
                              {quizAuraBreakdown.afterPoints.toLocaleString()} Aura
                            </span>
                          </div>
                          {quizAuraBreakdown.comboBadgeText && (
                            <div
                              data-testid="quiz-combo-badge"
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff4e5] border border-[#ffd8a8] text-[#9c4221] text-xs font-black"
                            >
                              {quizAuraBreakdown.comboBadgeText}
                            </div>
                          )}
                          <ul className="space-y-1.5 text-xs">
                            {quizAuraBreakdown.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-3 py-1 border-b border-[#e8e4f1] last:border-b-0"
                              >
                                <span className="font-medium text-[#383354]">{item.label}</span>
                                <span className="font-bold text-[#1a7a3f] tabular-nums">
                                  +{item.amount.toLocaleString()} Aura
                                </span>
                              </li>
                            ))}
                          </ul>
                          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#d4edc8] text-sm font-black text-[#1a7a3f]">
                            <span>Total Added</span>
                            <span data-testid="quiz-aura-total" className="tabular-nums">
                              +{quizAuraBreakdown.totalAdded.toLocaleString()} Aura
                            </span>
                          </div>
                        </div>
                      )}

                      {attemptResult.passed && quizAuraBreakdown && quizAuraBreakdown.totalAdded === 0 && (
                        <div
                          data-testid="quiz-aura-breakdown"
                          className="rounded-xl border border-[#e8e4f1] bg-[#faf8ff] px-4 py-3 text-xs text-[#615d76] flex items-center justify-between gap-2"
                        >
                          <span>Quiz mastery and active bonus quests for this pass were already claimed.</span>
                          <span data-testid="quiz-aura-total" className="font-bold text-[#285137] tabular-nums">
                            +0 Aura
                          </span>
                        </div>
                      )}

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

                      {attemptResult.passed && (
                        <div className="rounded-xl border border-[#dfd5f8] bg-[#faf8ff] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider text-[#5637ca]">
                              🚀 Keep Practicing
                            </p>
                            <p className="text-xs text-[#4b4563] mt-0.5">
                              {onNavigateTab
                                ? 'Put what you just mastered into action with real numbers or historical market scenarios.'
                                : 'Ready to apply this? Open the Calculator tab to test your own numbers or try Market Replay!'}
                            </p>
                          </div>
                          {onNavigateTab && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  soundFx.playTactileClick();
                                  onNavigateTab('calculator');
                                }}
                                className={FW_QUIET}
                              >
                                🧮 Practice in Calculator
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  soundFx.playTactileClick();
                                  onNavigateTab('simulation');
                                }}
                                className={FW_QUIET}
                              >
                                🎮 Try Market Replay
                              </button>
                            </div>
                          )}
                        </div>
                      )}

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
                    <form onSubmit={handleSubmitQuiz} className="space-y-4">
                      {/* Quiz Stepper Header & Progress Dots */}
                      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                        <span
                          data-testid="quiz-question-counter"
                          className="text-xs font-black uppercase tracking-wider text-[#5637ca]"
                        >
                          Question {safeQuizIdx + 1} of {totalQuestions}
                        </span>

                        <div className="flex items-center gap-1.5" role="group" aria-label="Quiz Question Progress">
                          {activeQuiz.questions.map((q, idx) => {
                            const isCurrent = idx === safeQuizIdx;
                            const isAnswered = Boolean(selectedAnswers[q.id]);
                            return (
                              <button
                                key={q.id}
                                type="button"
                                aria-label={`Go to Question ${idx + 1}`}
                                aria-current={isCurrent ? 'step' : undefined}
                                onClick={() => {
                                  soundFx.playTactileClick();
                                  setActiveQuizIdx(idx);
                                }}
                                className={`h-3 rounded-full transition-all cursor-pointer ${
                                  isCurrent
                                    ? 'w-7 bg-[#5637ca] ring-2 ring-[#dfd5f8]'
                                    : isAnswered
                                      ? 'w-3 bg-[#1a7a3f]'
                                      : 'w-3 bg-[#d8d0ec] hover:bg-[#b5a7df]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {currentQuizQuestion && (() => {
                        const question = currentQuizQuestion;
                        const promptId = `prompt-${question.id}`;
                        const hintText =
                          TOPIC_QUIZ_HINTS[activeQuiz.id]?.[question.id] ?? QUIZ_HINTS[question.id];
                        const isHintOpen = !!openHints[question.id];

                        return (
                          <fieldset
                            key={question.id}
                            role="radiogroup"
                            aria-labelledby={promptId}
                            className="animate-fadeIn border border-[#e8e4f1] rounded-2xl p-4 sm:p-5 bg-[#fbfaff] space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <legend
                                id={promptId}
                                className="text-sm sm:text-base font-bold text-[#222038]"
                              >
                                {safeQuizIdx + 1}. {question.prompt}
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
                              <div className="p-3 rounded-xl bg-white border border-[#dfd5f8] text-xs text-[#4f32a9] font-medium flex items-center gap-2.5 animate-fadeIn">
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
                      })()}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#e8e4f1]">
                        <button
                          type="button"
                          disabled={safeQuizIdx === 0}
                          onClick={() => {
                            soundFx.playTactileClick();
                            setActiveQuizIdx((idx) => Math.max(0, idx - 1));
                          }}
                          className={FW_QUIET}
                        >
                          ← Previous
                        </button>

                        <span className="text-xs text-[#615d76] font-semibold">
                          {answeredCount} of {totalQuestions} answered
                        </span>

                        {safeQuizIdx < totalQuestions - 1 ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playTactileClick();
                              setActiveQuizIdx((idx) => Math.min(totalQuestions - 1, idx + 1));
                            }}
                            className={FW_BUTTON}
                          >
                            Next Question →
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={isSubmitting}
                            className={FW_BUTTON}
                          >
                            {isSubmitting ? 'Checking...' : 'Submit Quiz'}
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Compact Reference Notes Drawer at Bottom */}
            <div className="pt-3 border-t border-[#e8e4f1]">
              <button
                type="button"
                aria-expanded={showReferenceNotes}
                onClick={() => {
                  soundFx.playTactileClick();
                  setShowReferenceNotes((open) => !open);
                }}
                className="fw-quiet text-xs w-full sm:w-auto"
              >
                <span>📚 Full Reference Notes</span>
                <span className="text-[11px] text-[#615d76]">
                  {showReferenceNotes ? '▲ Hide' : '▼ Show textbook & sources'}
                </span>
              </button>

              {showReferenceNotes && (
                <div
                  data-testid="reference-notes-drawer"
                  className="mt-3 rounded-xl border border-[#e8e4f1] bg-[#fbfaff] p-4 space-y-4 animate-fadeIn"
                >
                  <div className={`space-y-4 ${fontSize === 'large' ? 'text-base' : 'text-sm'}`}>
                    {fullGuideSections.map((section, idx) => (
                      <div key={idx} className="space-y-1">
                        <h4 className="font-black text-[#222038]">{section.title}</h4>
                        {renderSectionLines(section.lines)}
                      </div>
                    ))}
                  </div>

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
              )}
            </div>
          </article>
        </>
      )}
    </div>
  );
}

export default LearningView;

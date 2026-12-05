import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import LearningView from './LearningView';
import { loadAuraState, saveAuraState } from '../aura/auraService';
import { Quiz } from '../../api/types';
import { QuizScoringData } from './content/serverAnswerKeys';
import { soundFx } from '../gamification/soundFxService';

function answerQuizQuestions(optionPatterns: (RegExp | string)[]) {
  optionPatterns.forEach((pattern, index) => {
    fireEvent.click(screen.getByLabelText(pattern));
    if (index < optionPatterns.length - 1) {
      fireEvent.click(screen.getByRole('button', { name: /Next Question →/i }));
    }
  });
}

describe('LearningView Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('verifies all 5 topic summaries render in the navigation list', () => {
    render(<LearningView />);

    // 1. All 5 topic summaries render in the navigation list
    expect(screen.getByRole('button', { name: /Certificates of Deposit \(CDs\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /High-Yield Savings Accounts \(HYSAs\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Introduction to Stocks/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exchange-Traded Funds \(ETFs\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Options Primer \(Educational Only\)/i })).toBeInTheDocument();
  });

  it('displays focused story stage by default without textbook/quiz dump, and toggles Full Reference Notes drawer', () => {
    render(<LearningView />);

    // Check initial lesson (CDs) starts cleanly on Stage 1 Story without Quiz or Reference Notes dumped
    expect(screen.getByTestId('verified-curriculum-badge')).toHaveTextContent(/Verified Curriculum/i);
    expect(screen.queryByTestId('draft-status-badge')).not.toBeInTheDocument();
    expect(screen.queryByText(/Draft Content/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit Quiz/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('reference-notes-drawer')).not.toBeInTheDocument();
    expect(screen.getByText(/Chapter 1 of 4/i)).toBeInTheDocument();

    // Opening the Full Reference Notes drawer reveals the textbook & official sources
    fireEvent.click(screen.getByRole('button', { name: /Full Reference Notes/i }));
    expect(screen.getByTestId('reference-notes-drawer')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /https:\/\/www.fdic.gov\/resources\/deposit-insurance\/financial-products-insured\//i })
    ).toBeInTheDocument();

    // Select "Introduction to Stocks" lesson -> resets cleanly to Stage 1 with Reference Notes tucked away
    const stocksNavBtn = screen.getByRole('button', { name: /Introduction to Stocks/i });
    fireEvent.click(stocksNavBtn);

    expect(screen.getByRole('heading', { level: 3, name: /Introduction to Stocks/i })).toBeInTheDocument();
    expect(screen.queryByTestId('reference-notes-drawer')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Full Reference Notes/i }));
    expect(screen.getByText(/A stock \(also known as an equity share\) represents fractional ownership/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /https:\/\/www.investor.gov\/introduction-investing\/investing-basics\/investment-products\/stocks/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /https:\/\/www.finra.org\/investors\/investing\/investment-products\/stocks/i })).toBeInTheDocument();

    // Select "Exchange-Traded Funds (ETFs)" lesson
    const etfNavBtn = screen.getByRole('button', { name: /Exchange-Traded Funds \(ETFs\)/i });
    fireEvent.click(etfNavBtn);
    expect(screen.getByRole('heading', { level: 3, name: /Exchange-Traded Funds \(ETFs\)/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Full Reference Notes/i }));
    expect(screen.getByText(/An Exchange-Traded Fund \(ETF\) is a pooled investment vehicle/i)).toBeInTheDocument();
  });

  it('validates that every question is answered before submitting and jumps to skipped questions', () => {
    render(<LearningView />);

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Stepper starts on Question 1 of 4 and hides Submit Quiz until last question
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 1 of 4');
    expect(screen.queryByRole('button', { name: /Submit Quiz/i })).not.toBeInTheDocument();

    // Jump straight to Question 4 via progress dot without answering any questions
    fireEvent.click(screen.getByRole('button', { name: /Go to Question 4/i }));
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 4 of 4');

    const submitBtn = screen.getByRole('button', { name: /Submit Quiz/i });
    fireEvent.click(submitBtn);

    // Should display validation error and jump back to first unanswered question (Q1)
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Please answer all questions before submitting/i);
    expect(alert).toHaveTextContent(/4 unanswered/i);
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 1 of 4');

    // Answer only question 1, jump to Q4, submit again
    const optB = screen.getByLabelText(/A time deposit account that holds a fixed sum/i);
    fireEvent.click(optB);
    fireEvent.click(screen.getByRole('button', { name: /Go to Question 4/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/3 unanswered/i);
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 2 of 4');
  });

  it('submits attempt with correct answers via stepper, returning score feedback, explanations, and practice CTAs', () => {
    const onNavigateTab = vi.fn();
    render(<LearningView onNavigateTab={onNavigateTab} />);

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Answer all 4 questions correctly for default CDs quiz one by one
    answerQuizQuestions([
      /A time deposit account that holds a fixed sum/i,
      /Deposits are insured up to \$250,000 per depositor/i,
      /The depositor is assessed an early withdrawal penalty/i,
      /A sharp increase in prevailing market interest rates/i,
    ]);

    const submitBtn = screen.getByRole('button', { name: /Submit Quiz/i });
    fireEvent.click(submitBtn);

    // Verify score feedback
    expect(screen.getByTestId('quiz-score-pct')).toHaveTextContent('100.00%');
    expect(screen.getByTestId('quiz-correct-count')).toHaveTextContent('4 of 4 correct');
    expect(screen.getByText(/🎉 Passed!/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: Passed/i)).toBeInTheDocument();

    // Verify explanations are displayed
    expect(screen.getByText(/Detailed Explanations/i)).toBeInTheDocument();
    expect(screen.getByText(/A Certificate of Deposit \(CD\) is a promissory time deposit/i)).toBeInTheDocument();
    expect(screen.getByText(/Standard CDs at FDIC-insured depository institutions are backed/i)).toBeInTheDocument();

    // Verify cross-feature practice CTAs trigger navigation callback
    fireEvent.click(screen.getByRole('button', { name: /Practice in Calculator/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('calculator');
    fireEvent.click(screen.getByRole('button', { name: /Try Market Replay/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('simulation');

    // Verify topic progress updated to completed
    expect(screen.getByText(/✓ Completed \(80%\+ Passed\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed: 1 of 5 Topics/i)).toBeInTheDocument();
    expect(screen.getByTestId('progress-attempts')).toHaveTextContent('1');
    expect(screen.getByTestId('progress-latest')).toHaveTextContent('100.00%');
    expect(screen.getByTestId('progress-best')).toHaveTextContent('100.00%');
  });

  it('enforces pass threshold of 80% (passes at 80.00%+, fails below 80.00%)', () => {
    // 5-question quiz to explicitly test the exact 80.00% boundary (4/5 = 80.00% passes; 3/5 = 60.00% fails)
    const fiveQuestionQuiz: Quiz = {
      id: 'quiz-cd-basics',
      version: 1,
      lesson_id: 'cd-basics',
      questions: [
        {
          id: 'q1',
          prompt: 'Question 1',
          options: [
            { id: 'opt_a', text: 'Correct Option 1' },
            { id: 'opt_b', text: 'Incorrect Option 1' },
          ],
        },
        {
          id: 'q2',
          prompt: 'Question 2',
          options: [
            { id: 'opt_a', text: 'Correct Option 2' },
            { id: 'opt_b', text: 'Incorrect Option 2' },
          ],
        },
        {
          id: 'q3',
          prompt: 'Question 3',
          options: [
            { id: 'opt_a', text: 'Correct Option 3' },
            { id: 'opt_b', text: 'Incorrect Option 3' },
          ],
        },
        {
          id: 'q4',
          prompt: 'Question 4',
          options: [
            { id: 'opt_a', text: 'Correct Option 4' },
            { id: 'opt_b', text: 'Incorrect Option 4' },
          ],
        },
        {
          id: 'q5',
          prompt: 'Question 5',
          options: [
            { id: 'opt_a', text: 'Correct Option 5' },
            { id: 'opt_b', text: 'Incorrect Option 5' },
          ],
        },
      ],
    };

    const fiveQuestionKey: QuizScoringData = {
      answerKey: {
        q1: 'opt_a',
        q2: 'opt_a',
        q3: 'opt_a',
        q4: 'opt_a',
        q5: 'opt_a',
      },
      explanations: {
        q1: 'Q1 explanation.',
        q2: 'Q2 explanation.',
        q3: 'Q3 explanation.',
        q4: 'Q4 explanation.',
        q5: 'Q5 explanation.',
      },
    };

    render(
      <LearningView
        quizzes={{ 'quiz-cd-basics': fiveQuestionQuiz }}
        serverAnswerKeys={{ 'quiz-cd-basics': fiveQuestionKey }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Fail attempt: 3 of 5 correct (60.00% < 80.00%)
    answerQuizQuestions([
      'Correct Option 1',
      'Correct Option 2',
      'Correct Option 3',
      'Incorrect Option 4',
      'Incorrect Option 5',
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    // 60.00% score and failed status
    expect(screen.getByTestId('quiz-score-pct')).toHaveTextContent('60.00%');
    expect(screen.getByTestId('quiz-correct-count')).toHaveTextContent('3 of 5 correct');
    expect(screen.getByText(/⚠️ Needs Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: Failed/i)).toBeInTheDocument();
    expect(screen.getByText(/You did not achieve the required 80% passing threshold/i)).toBeInTheDocument();

    // Retry and answer 4 of 5 correctly (80.00% >= 80.00%)
    const retryBtn = screen.getByRole('button', { name: /Retry Quiz/i });
    fireEvent.click(retryBtn);

    // Form is reset to Question 1
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 1 of 5');

    answerQuizQuestions([
      'Correct Option 1',
      'Correct Option 2',
      'Correct Option 3',
      'Correct Option 4',
      'Incorrect Option 5',
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    // 80.00% score and passed status
    expect(screen.getByTestId('quiz-score-pct')).toHaveTextContent('80.00%');
    expect(screen.getByTestId('quiz-correct-count')).toHaveTextContent('4 of 5 correct');
    expect(screen.getByText(/🎉 Passed!/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: Passed/i)).toBeInTheDocument();
  });

  it('allows retrying quiz to reset selections and attempt state', () => {
    render(<LearningView />);

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Select all 4 via stepper
    answerQuizQuestions([
      /A time deposit account that holds a fixed sum/i,
      /Deposits are insured up to \$250,000 per depositor/i,
      /The depositor is assessed an early withdrawal penalty/i,
      /A sharp increase in prevailing market interest rates/i,
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));
    expect(screen.getByTestId('quiz-score-pct')).toHaveTextContent('100.00%');

    // Click retry
    const retryBtn = screen.getByRole('button', { name: /Retry Quiz/i });
    fireEvent.click(retryBtn);

    // Submission form is back on Question 1, score banner is removed
    expect(screen.queryByTestId('quiz-score-pct')).not.toBeInTheDocument();
    expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 1 of 4');
    expect(screen.getByText(/0 of 4 answered/i)).toBeInTheDocument();
  });

  it('renders only topic grid when initialTopicId is null, and toggles lesson open and closed', () => {
    render(<LearningView initialTopicId={null} />);

    // Shows 5 topic buttons and welcome guide
    expect(screen.getByText(/Pick a topic above to begin/i)).toBeInTheDocument();
    expect(screen.queryByTestId('verified-curriculum-badge')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit Quiz/i })).not.toBeInTheDocument();

    // Clicking a topic opens the lesson
    const cdBtn = screen.getByRole('button', { name: /Certificates of Deposit \(CDs\)/i });
    fireEvent.click(cdBtn);

    expect(screen.getByTestId('verified-curriculum-badge')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Back to all topics/i })).toBeInTheDocument();

    // Clicking Back to all topics closes the lesson
    fireEvent.click(screen.getByRole('button', { name: /Back to all topics/i }));
    expect(screen.getByText(/Pick a topic above to begin/i)).toBeInTheDocument();
    expect(screen.queryByTestId('verified-curriculum-badge')).not.toBeInTheDocument();
  });

  it('awards +25 Aura once per unique Quick Check card, ignores wrong answers, dispatches storage events, and isolates storageScope', () => {
    const storageEventSpy = vi.fn();
    window.addEventListener('storage', storageEventSpy);

    try {
      const view = render(<LearningView initialTopicId="cd-basics" storageScope="test-learner" />);

      // Initial aura is 0
      expect(loadAuraState('test-learner').points).toBe(0);

      // 1. Wrong Quick Check answer does NOT award Aura or dispatch storage event
      fireEvent.click(screen.getByRole('button', { name: /Yes, it changes every week/i }));
      expect(screen.getByText(/↺ Try other/i)).toBeInTheDocument();
      expect(loadAuraState('test-learner').points).toBe(0);
      expect(storageEventSpy).not.toHaveBeenCalled();

      // 2. Correct Quick Check answer awards +25 Aura and dispatches storage event once
      const correctBtn = screen.getByRole('button', { name: /Nope — your APY stays locked!/i });
      fireEvent.click(correctBtn);

      expect(screen.getByText(/✓ \+25 Aura/i)).toBeInTheDocument();
      expect(loadAuraState('test-learner').points).toBe(25);
      expect(loadAuraState('test-learner').learningAwards?.['lesson-card:cd-basics:cd-1']).toBe(25);
      expect(storageEventSpy).toHaveBeenCalledTimes(1);

      // 3. Re-clicking the same correct answer does NOT double-award Aura or fire another storage event
      fireEvent.click(correctBtn);
      expect(loadAuraState('test-learner').points).toBe(25);
      expect(storageEventSpy).toHaveBeenCalledTimes(1);

      // 4. Advancing to chapter 2 awards another +25 Aura (+50 total) on correct Quick Check
      fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
      fireEvent.click(screen.getByRole('button', { name: /Usually no — it is one lump sum/i }));

      expect(screen.getByText(/✓ \+25 Aura/i)).toBeInTheDocument();
      expect(loadAuraState('test-learner').points).toBe(50);
      expect(loadAuraState('test-learner').learningAwards?.['lesson-card:cd-basics:cd-2']).toBe(25);
      expect(storageEventSpy).toHaveBeenCalledTimes(2);

      // Default/guest storageScope remains isolated and unaffected
      expect(loadAuraState().points).toBe(0);

      // 5. Aliased topicId normalizes cleanly when crediting a scoped card award
      view.unmount();
      render(<LearningView initialTopicId="stocks-basics" storageScope="test-learner" />);
      fireEvent.click(screen.getByRole('button', { name: /Fractional ownership in the company/i }));

      const finalAura = loadAuraState('test-learner');
      expect(finalAura.points).toBe(75);
      expect(finalAura.learningAwards?.['lesson-card:stock-basics:stk-1']).toBe(25);
      expect(storageEventSpy).toHaveBeenCalledTimes(3);
    } finally {
      window.removeEventListener('storage', storageEventSpy);
    }
  });

  it('prevents skipping Quick Checks when clicking Finish Story Cards and keeps Step 2 locked until all 4 are answered', () => {
    render(<LearningView initialTopicId="cd-basics" storageScope="skip-guard-learner" />);

    expect(screen.getByRole('button', { name: /Step 2: Apply/i })).toBeDisabled();

    // Skip all 4 Quick Checks and click Finish Story Cards
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
    fireEvent.click(screen.getByRole('button', { name: /Finish Story Cards 🎉/i }));

    // Bridge must NOT appear; user is guided back to Chapter 1 with gentle notice
    expect(screen.queryByTestId('bridge-to-practice')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: /The Money Time Capsule/i })).toBeInTheDocument();
    expect(screen.getByTestId('quick-check-notice')).toHaveTextContent(
      /Answer this Quick Check first so we know you've got it! \(4 remaining\)/i
    );

    // Answer Chapter 1, skip Chapter 2, answer Chapters 3 and 4 -> Finish jumps to Chapter 2
    fireEvent.click(screen.getByRole('button', { name: /Nope — your APY stays locked!/i }));
    expect(screen.queryByTestId('quick-check-notice')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i })); // Chapter 2 (skipped)
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i })); // Chapter 3
    fireEvent.click(screen.getByRole('button', { name: /No — keep emergency cash liquid!/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i })); // Chapter 4
    fireEvent.click(screen.getByRole('button', { name: /Up to \$250,000/i }));
    fireEvent.click(screen.getByRole('button', { name: /Finish Story Cards 🎉/i }));

    expect(screen.queryByTestId('bridge-to-practice')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: /Lump Sum, Steady Growth/i })).toBeInTheDocument();
    expect(screen.getByTestId('quick-check-notice')).toHaveTextContent(
      /Answer this Quick Check first so we know you've got it! \(1 remaining\)/i
    );
    expect(screen.getByRole('button', { name: /Step 2: Apply/i })).toBeDisabled();
  });

  it('requires the correct Quick Check answer before advancing on wrong attempts or unlocking Stage 2 Bridge', () => {
    render(<LearningView initialTopicId="cd-basics" storageScope="wrong-gate-learner" />);

    // Pick wrong answer on Chapter 1 -> clicking Next Chapter blocks advancement and shows prompt
    fireEvent.click(screen.getByRole('button', { name: /Yes, it changes every week/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));

    expect(screen.getByRole('heading', { level: 4, name: /The Money Time Capsule/i })).toBeInTheDocument();
    expect(screen.getByTestId('quick-check-notice')).toHaveTextContent(
      'Pick the right option (↺ Try other) so it clicks before moving on!'
    );
    expect(screen.getByRole('button', { name: /Step 2: Apply/i })).toBeDisabled();

    // understoodMap should NOT have been marked true for the wrong answer
    const savedConcepts = localStorage.getItem('fw:practice:v1:concepts:wrong-gate-learner:cd-basics');
    if (savedConcepts) {
      expect(JSON.parse(savedConcepts).understoodMap['0']).not.toBe(true);
    }

    // Pick the right answer -> notice clears and Chapter 2 opens on Next Chapter
    fireEvent.click(screen.getByRole('button', { name: /Nope — your APY stays locked!/i }));
    expect(screen.queryByTestId('quick-check-notice')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
    expect(screen.getByRole('heading', { level: 4, name: /Lump Sum, Steady Growth/i })).toBeInTheDocument();
  });

  it('transitions to Stage 2 Bridge to Practice with $12.33 CD math after all 4 Quick Checks and awards +50 Aura', () => {
    const storageEventSpy = vi.fn();
    window.addEventListener('storage', storageEventSpy);

    try {
      render(<LearningView initialTopicId="cd-basics" storageScope="bridge-learner" />);

      // Bridge is not visible before finishing the 4 story chapters
      expect(screen.queryByTestId('bridge-to-practice')).not.toBeInTheDocument();

      // Complete all 4 story chapters and their Quick Checks
      fireEvent.click(screen.getByRole('button', { name: /Nope — your APY stays locked!/i }));
      fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
      fireEvent.click(screen.getByRole('button', { name: /Usually no — it is one lump sum/i }));
      fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
      fireEvent.click(screen.getByRole('button', { name: /No — keep emergency cash liquid!/i }));
      fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
      fireEvent.click(screen.getByRole('button', { name: /Up to \$250,000/i }));

      // Step 2 unlocks automatically once all 4 Quick Checks are answered
      expect(screen.getByRole('button', { name: /Step 2: Apply/i })).not.toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /Finish Story Cards 🎉/i }));

      // Stage 2 Bridge to Practice renders cleanly on its own stage (Story card is hidden)
      const bridge = screen.getByTestId('bridge-to-practice');
      expect(bridge).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Next Chapter →/i })).not.toBeInTheDocument();
      expect(bridge).toHaveTextContent(/Bridge to Practice/i);
      expect(bridge).toHaveTextContent(/\+50 Aura/i);
      expect(bridge).not.toHaveTextContent(/\$12\.50/);

      // Wrong answer gives instant feedback without awarding Aura beyond the 4 cards (+100)
      fireEvent.click(screen.getByRole('button', { name: /~\$50\.00 \(the full 12-month yield\)/i }));
      expect(loadAuraState('bridge-learner').points).toBe(100);
      expect(bridge).toHaveTextContent(/↺ Try other/i);

      // Correct answer ($12.33 matching 90/365 × 5% × $1,000) awards +50 Aura once and shows Take Mastery Quiz CTA
      fireEvent.click(screen.getByRole('button', { name: /~\$12\.33 \(90 days of interest/i }));
      expect(loadAuraState('bridge-learner').points).toBe(150);
      expect(loadAuraState('bridge-learner').learningAwards?.['bridge:cd-basics']).toBe(50);
      expect(storageEventSpy).toHaveBeenCalledTimes(5);

      const continueBtn = screen.getByRole('button', { name: /Take Mastery Quiz →/i });
      fireEvent.click(continueBtn);

      expect(screen.queryByTestId('bridge-to-practice')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: /Knowledge Check Quiz/i })).toBeInTheDocument();
      expect(screen.getByTestId('quiz-question-counter')).toHaveTextContent('Question 1 of 4');
    } finally {
      window.removeEventListener('storage', storageEventSpy);
    }
  });

  it('displays an itemized Aura breakdown matching the exact before/after balance delta on quiz pass and retake', () => {
    render(<LearningView initialTopicId="cd-basics" storageScope="breakdown-learner" />);

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Pass CDs quiz at 100% -> Base (+150) + 4/4 Combo (+100) + Daily Quest (+350) + Weekly Quest (+500) + Badge (+1000) = +2,100 Aura
    answerQuizQuestions([
      /A time deposit account that holds a fixed sum/i,
      /Deposits are insured up to \$250,000 per depositor/i,
      /The depositor is assessed an early withdrawal penalty/i,
      /A sharp increase in prevailing market interest rates/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    const breakdown = screen.getByTestId('quiz-aura-breakdown');
    expect(breakdown).toHaveTextContent(/Base Quiz Mastery/i);
    expect(breakdown).toHaveTextContent(/\+150 Aura/i);
    expect(breakdown).toHaveTextContent(/🔥 Quiz Hot Streak Combo \(4\/4\): \+100 Aura/i);
    expect(screen.getByTestId('quiz-combo-badge')).toHaveTextContent(
      /🔥 Quiz Hot Streak Combo \(4\/4\): \+100 Aura/i
    );
    expect(breakdown).toHaveTextContent(/Quest Unlocked \("Ace a Financial Quiz"\)/i);
    expect(breakdown).toHaveTextContent(/\+350 Aura/i);
    expect(breakdown).toHaveTextContent(/Quest Unlocked \("Weekly Mastery Challenge"\)/i);
    expect(breakdown).toHaveTextContent(/\+500 Aura/i);
    expect(breakdown).toHaveTextContent(/Badge Unlocked \("(?:Zero Lookahead Oracle|Market Mastery Oracle)"\)/i);
    expect(breakdown).toHaveTextContent(/\+1,000 Aura/i);
    expect(breakdown).toHaveTextContent(/Balance: 0 → 2,100 Aura/i);
    expect(screen.getByTestId('quiz-aura-total')).toHaveTextContent('+2,100 Aura');
    expect(loadAuraState('breakdown-learner').points).toBe(2100);
    expect(loadAuraState('breakdown-learner').learningAwards?.['lesson-combo:cd-basics']).toBe(100);

    // Retaking and passing the same quiz reports +0 Aura cleanly
    fireEvent.click(screen.getByRole('button', { name: /Retry Quiz/i }));
    answerQuizQuestions([
      /A time deposit account that holds a fixed sum/i,
      /Deposits are insured up to \$250,000 per depositor/i,
      /The depositor is assessed an early withdrawal penalty/i,
      /A sharp increase in prevailing market interest rates/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(screen.getByTestId('quiz-aura-total')).toHaveTextContent('+0 Aura');
    expect(loadAuraState('breakdown-learner').points).toBe(2100);
  });

  it('includes streak multiplier and Infinite Aura Mogul bonus in the itemized quiz Aura breakdown', () => {
    const base = loadAuraState('mogul-quiz-learner');
    saveAuraState(
      {
        ...base,
        points: 9600,
        streakDays: 7,
        multiplier: 1.5,
      },
      'mogul-quiz-learner'
    );

    render(<LearningView initialTopicId="hysa-basics" storageScope="mogul-quiz-learner" />);

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    answerQuizQuestions([
      /predominantly offered by online institutions/i,
      /The interest rate is variable/i,
      /combines high liquidity and capital preservation/i,
      /Purchasing power decreases/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    // Expected: Base (+150) + 4/4 Combo (+100) + Quest Quiz (350 base + 175 mult) + Weekly (500 base + 250 mult) + Zero Lookahead (+1000) + Infinite Aura Mogul (+2500) = +5,025
    const after = loadAuraState('mogul-quiz-learner');
    expect(after.points - 9600).toBe(5025);

    const breakdown = screen.getByTestId('quiz-aura-breakdown');
    expect(breakdown).toHaveTextContent(/🔥 Quiz Hot Streak Combo \(4\/4\): \+100 Aura/i);
    expect(breakdown).toHaveTextContent(/Streak Multiplier Bonus \(1\.5×\)/i);
    expect(breakdown).toHaveTextContent(/\+425 Aura/i);
    expect(breakdown).toHaveTextContent(/Badge Unlocked \("Infinite Aura Mogul"\)/i);
    expect(breakdown).toHaveTextContent(/\+2,500 Aura/i);
    expect(screen.getByTestId('quiz-aura-total')).toHaveTextContent('+5,025 Aura');
  });

  it('plays story sound effects and preserves Story progress when switching to Quiz and back', () => {
    const flipSpy = vi.spyOn(soundFx, 'playMysteryCardFlip');
    const coinSpy = vi.spyOn(soundFx, 'playCoinPing');

    render(<LearningView initialTopicId="cd-basics" storageScope="stage-switch-learner" />);

    // Answer Chapter 1 Quick Check and advance to Chapter 2
    fireEvent.click(screen.getByRole('button', { name: /Nope — your APY stays locked!/i }));
    expect(coinSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Next Chapter →/i }));
    expect(flipSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 4, name: /Lump Sum, Steady Growth/i })).toBeInTheDocument();

    // Switch to Step 3: Quiz, then return to Step 1: Story
    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));
    expect(screen.queryByRole('heading', { level: 4, name: /Lump Sum, Steady Growth/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Step 1: Story/i }));
    expect(screen.getByRole('heading', { level: 4, name: /Lump Sum, Steady Growth/i })).toBeInTheDocument();
    expect(screen.getByText(/1\/4 Checks Done/i)).toBeInTheDocument();
  });

  it('locks Unit 5 Options Primer by default, supports Jump to Stocks and Unlock Early (150 Aura), and auto-unlocks for direct initialTopicId', () => {
    const chimeSpy = vi.spyOn(soundFx, 'playLevelUpChime');
    const storageEventSpy = vi.fn();
    window.addEventListener('storage', storageEventSpy);

    try {
      const view = render(<LearningView initialTopicId={null} storageScope="boss-gate-learner" />);

      const optionsBtn = screen.getByRole('button', { name: /Options Primer \(Educational Only\)/i });
      expect(optionsBtn).toHaveAttribute('data-locked', 'true');
      expect(optionsBtn).toHaveTextContent(/Boss Stage/i);

      // Clicking locked Unit 5 opens the Boss Stage Unlock Card instead of the lesson
      fireEvent.click(optionsBtn);
      const unlockCard = screen.getByTestId('boss-stage-unlock-card');
      expect(unlockCard).toHaveTextContent(
        /🔒 Boss Stage Locked — Pass Introduction to Stocks or ETFs to unlock Free, OR unlock early for 150 Aura!/i
      );

      // Clicking Unlock Early with 0 Aura shows notice and stays locked
      fireEvent.click(screen.getByRole('button', { name: /Unlock Early \(150 Aura\)/i }));
      expect(screen.getByTestId('boss-unlock-notice')).toHaveTextContent(/need 150 more Aura/i);
      expect(loadAuraState('boss-gate-learner').points).toBe(0);

      // Clicking Jump to Stocks opens Introduction to Stocks
      fireEvent.click(screen.getByRole('button', { name: /Jump to Stocks/i }));
      expect(screen.queryByTestId('boss-stage-unlock-card')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: /Introduction to Stocks/i })).toBeInTheDocument();

      // Give learner 200 Aura, click locked Unit 5, and unlock early for 150 Aura
      const base = loadAuraState('boss-gate-learner');
      saveAuraState({ ...base, points: 200 }, 'boss-gate-learner');
      fireEvent(window, new Event('storage'));
      storageEventSpy.mockClear();

      fireEvent.click(screen.getByRole('button', { name: /Options Primer \(Educational Only\)/i }));
      fireEvent.click(screen.getByRole('button', { name: /Unlock Early \(150 Aura\)/i }));

      const afterUnlock = loadAuraState('boss-gate-learner');
      expect(afterUnlock.points).toBe(50);
      expect(afterUnlock.learningAwards?.['unlock-early:options-intro']).toBe(1);
      expect(chimeSpy).toHaveBeenCalledTimes(1);
      expect(storageEventSpy).toHaveBeenCalled();
      expect(screen.queryByTestId('boss-stage-unlock-card')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 3, name: /Options Primer \(Educational Only\)/i })
      ).toBeInTheDocument();

      // Direct testing via initialTopicId="options-intro" auto-unlocks cleanly
      view.unmount();
      render(<LearningView initialTopicId="options-intro" storageScope="direct-options-learner" />);
      expect(
        screen.getByRole('heading', { level: 3, name: /Options Primer \(Educational Only\)/i })
      ).toBeInTheDocument();
      expect(screen.queryByTestId('boss-stage-unlock-card')).not.toBeInTheDocument();
    } finally {
      window.removeEventListener('storage', storageEventSpy);
    }
  });

  it('unlocks Unit 5 for free when Stocks quiz passes and awards +300 Mastery Crown Chest when all 5 units are mastered', () => {
    const scope = 'mastery-chest-learner';
    const progressKey = `fw-practice:v1:quiz-progress:${scope}`;
    const makeItem = (lesson_id: string, completed: boolean) => ({
      lesson_id,
      quiz_version: 1,
      attempt_count: completed ? 1 : 0,
      best_score_pct: completed ? '100.00' : '0.00',
      latest_score_pct: completed ? '100.00' : '0.00',
      completed,
    });

    // Seed CDs, HYSAs, ETFs as completed; Stocks + Options still incomplete -> Unit 5 unlocked via ETFs!
    localStorage.setItem(
      progressKey,
      JSON.stringify({
        'cd-basics': makeItem('cd-basics', true),
        'hysa-basics': makeItem('hysa-basics', true),
        'stock-basics': makeItem('stock-basics', false),
        'etf-basics': makeItem('etf-basics', true),
        'options-intro': makeItem('options-intro', false),
      })
    );

    render(<LearningView initialTopicId={null} storageScope={scope} />);

    // Mastery Chest shows 3 / 5 Units Mastered
    const chest = screen.getByTestId('mastery-crown-chest');
    expect(chest).toHaveTextContent(/3 \/ 5 Units Mastered -> \+300 Mastery Chest!/i);

    // Unit 5 is unlocked because ETFs is completed
    const optionsBtn = screen.getByRole('button', { name: /Options Primer \(Educational Only\)/i });
    expect(optionsBtn).not.toHaveAttribute('data-locked', 'true');

    // Pass Stocks (4/5)
    fireEvent.click(screen.getByRole('button', { name: /Introduction to Stocks/i }));
    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));
    answerQuizQuestions([
      /A fractional equity ownership stake in the corporation/i,
      /FDIC protects bank deposits from bank failures/i,
      /Capital appreciation .* and dividend distributions/i,
      /Company-specific \(idiosyncratic\) risks/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));
    expect(screen.getByTestId('mastery-crown-chest')).toHaveTextContent(
      /4 \/ 5 Units Mastered -> \+300 Mastery Chest!/i
    );
    expect(loadAuraState(scope).learningAwards?.['learning-mastery-chest']).toBeUndefined();

    // Pass Options Primer (5/5) -> auto-awards +300 Mastery Crown Chest
    fireEvent.click(screen.getByRole('button', { name: /Options Primer \(Educational Only\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));
    answerQuizQuestions([
      /to buy 100 shares of the underlying stock at a specified strike price/i,
      /The total premium \(cost\) paid upfront to purchase the option contract/i,
      /The natural erosion of an option's extrinsic value over time/i,
      /high leverage, rapid time decay, complex Greek sensitivities/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(screen.getByTestId('mastery-crown-chest')).toHaveTextContent(
      /5 \/ 5 Units Mastered · \+300 Mastery Chest Claimed!/i
    );
    const breakdown = screen.getByTestId('quiz-aura-breakdown');
    expect(breakdown).toHaveTextContent(/Mastery Crown Chest \(5\/5 Units\)/i);
    expect(breakdown).toHaveTextContent(/\+300 Aura/i);
    expect(loadAuraState(scope).learningAwards?.['learning-mastery-chest']).toBe(300);

    // Retaking Unit 5 does NOT double-award Mastery Crown Chest
    const balanceAfterChest = loadAuraState(scope).points;
    fireEvent.click(screen.getByRole('button', { name: /Retry Quiz/i }));
    answerQuizQuestions([
      /to buy 100 shares of the underlying stock at a specified strike price/i,
      /The total premium \(cost\) paid upfront to purchase the option contract/i,
      /The natural erosion of an option's extrinsic value over time/i,
      /high leverage, rapid time decay, complex Greek sensitivities/i,
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));
    expect(screen.getByTestId('quiz-aura-total')).toHaveTextContent('+0 Aura');
    expect(loadAuraState(scope).points).toBe(balanceAfterChest);
  });

  it('displays live Combo Bonus Potential in Stage 3 header and awards tiered +25/+50 combo streaks on pass', () => {
    const fiveQuestionQuiz: Quiz = {
      id: 'quiz-cd-basics',
      version: 1,
      lesson_id: 'cd-basics',
      questions: [
        {
          id: 'q1',
          prompt: 'Q1',
          options: [
            { id: 'opt_a', text: 'Right 1' },
            { id: 'opt_b', text: 'Wrong 1' },
          ],
        },
        {
          id: 'q2',
          prompt: 'Q2',
          options: [
            { id: 'opt_a', text: 'Right 2' },
            { id: 'opt_b', text: 'Wrong 2' },
          ],
        },
        {
          id: 'q3',
          prompt: 'Q3',
          options: [
            { id: 'opt_a', text: 'Right 3' },
            { id: 'opt_b', text: 'Wrong 3' },
          ],
        },
        {
          id: 'q4',
          prompt: 'Q4',
          options: [
            { id: 'opt_a', text: 'Right 4' },
            { id: 'opt_b', text: 'Wrong 4' },
          ],
        },
        {
          id: 'q5',
          prompt: 'Q5',
          options: [
            { id: 'opt_a', text: 'Right 5' },
            { id: 'opt_b', text: 'Wrong 5' },
          ],
        },
      ],
    };

    const fiveQuestionKey: QuizScoringData = {
      answerKey: { q1: 'opt_a', q2: 'opt_a', q3: 'opt_a', q4: 'opt_a', q5: 'opt_a' },
      explanations: { q1: 'E1', q2: 'E2', q3: 'E3', q4: 'E4', q5: 'E5' },
    };

    // 2-in-a-row max streak (Q1, Q2 right; Q3 wrong; Q4, Q5 right => 4/5 = 80% pass, +25 Aura combo)
    const view2 = render(
      <LearningView
        initialTopicId="cd-basics"
        storageScope="combo-2-learner"
        quizzes={{ 'quiz-cd-basics': fiveQuestionQuiz }}
        serverAnswerKeys={{ 'quiz-cd-basics': fiveQuestionKey }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));
    expect(screen.getByTestId('quiz-combo-potential')).toHaveTextContent(/🔥 Combo Bonus Potential/i);

    answerQuizQuestions(['Right 1', 'Right 2', 'Wrong 3', 'Right 4', 'Right 5']);
    expect(screen.getByTestId('quiz-combo-potential')).toHaveTextContent(/4\/4 Flawless Eligible/i);

    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));
    expect(screen.getByTestId('quiz-combo-badge')).toHaveTextContent(
      /🔥 Quiz Hot Streak Combo \(2\/5\): \+25 Aura/i
    );
    expect(loadAuraState('combo-2-learner').learningAwards?.['lesson-combo:cd-basics']).toBe(25);
    view2.unmount();

    // 3-in-a-row max streak (Q1, Q2, Q3 right; Q4 wrong; Q5 right => 4/5 = 80% pass, +50 Aura combo)
    render(
      <LearningView
        initialTopicId="cd-basics"
        storageScope="combo-3-learner"
        quizzes={{ 'quiz-cd-basics': fiveQuestionQuiz }}
        serverAnswerKeys={{ 'quiz-cd-basics': fiveQuestionKey }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));
    answerQuizQuestions(['Right 1', 'Right 2', 'Right 3', 'Wrong 4', 'Right 5']);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(screen.getByTestId('quiz-combo-badge')).toHaveTextContent(
      /🔥 Quiz Hot Streak Combo \(3\/5\): \+50 Aura/i
    );
    expect(loadAuraState('combo-3-learner').learningAwards?.['lesson-combo:cd-basics']).toBe(50);
  });

  it('awards the exact combo delta upgrade when retaking a passed quiz for a higher streak', () => {
    const fiveQuestionQuiz: Quiz = {
      id: 'quiz-cd-basics',
      version: 1,
      lesson_id: 'cd-basics',
      questions: [
        {
          id: 'q1',
          prompt: 'Q1',
          options: [
            { id: 'opt_a', text: 'Right 1' },
            { id: 'opt_b', text: 'Wrong 1' },
          ],
        },
        {
          id: 'q2',
          prompt: 'Q2',
          options: [
            { id: 'opt_a', text: 'Right 2' },
            { id: 'opt_b', text: 'Wrong 2' },
          ],
        },
        {
          id: 'q3',
          prompt: 'Q3',
          options: [
            { id: 'opt_a', text: 'Right 3' },
            { id: 'opt_b', text: 'Wrong 3' },
          ],
        },
        {
          id: 'q4',
          prompt: 'Q4',
          options: [
            { id: 'opt_a', text: 'Right 4' },
            { id: 'opt_b', text: 'Wrong 4' },
          ],
        },
        {
          id: 'q5',
          prompt: 'Q5',
          options: [
            { id: 'opt_a', text: 'Right 5' },
            { id: 'opt_b', text: 'Wrong 5' },
          ],
        },
      ],
    };

    const fiveQuestionKey: QuizScoringData = {
      answerKey: { q1: 'opt_a', q2: 'opt_a', q3: 'opt_a', q4: 'opt_a', q5: 'opt_a' },
      explanations: { q1: 'E1', q2: 'E2', q3: 'E3', q4: 'E4', q5: 'E5' },
    };

    render(
      <LearningView
        initialTopicId="cd-basics"
        storageScope="combo-upgrade-learner"
        quizzes={{ 'quiz-cd-basics': fiveQuestionQuiz }}
        serverAnswerKeys={{ 'quiz-cd-basics': fiveQuestionKey }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Step 3: Quiz/i }));

    // Attempt 1: 4/5 (80% pass, 3-in-a-row streak) -> +50 combo (+150 base + 50 combo + 350 daily + 500 weekly = 1,050)
    answerQuizQuestions(['Right 1', 'Right 2', 'Right 3', 'Wrong 4', 'Right 5']);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(screen.getByTestId('quiz-combo-badge')).toHaveTextContent(
      /🔥 Quiz Hot Streak Combo \(3\/5\): \+50 Aura/i
    );
    expect(loadAuraState('combo-upgrade-learner').learningAwards?.['lesson-combo:cd-basics']).toBe(50);
    expect(loadAuraState('combo-upgrade-learner').points).toBe(1050);

    // Attempt 2: Retry & score 5/5 (100% pass) -> upgrades combo from 50 to 100 (+50 delta) + 100% badge (+1,000)
    fireEvent.click(screen.getByRole('button', { name: /Retry Quiz/i }));
    answerQuizQuestions(['Right 1', 'Right 2', 'Right 3', 'Right 4', 'Right 5']);
    fireEvent.click(screen.getByRole('button', { name: /Submit Quiz/i }));

    expect(loadAuraState('combo-upgrade-learner').learningAwards?.['lesson-combo:cd-basics']).toBe(100);
    expect(loadAuraState('combo-upgrade-learner').points).toBe(2100);
    expect(screen.getByTestId('quiz-combo-badge')).toHaveTextContent(
      /🔥 Quiz Hot Streak Combo Upgrade \(5\/5\): \+50 Aura/i
    );
    const breakdown = screen.getByTestId('quiz-aura-breakdown');
    expect(breakdown).toHaveTextContent(/🔥 Quiz Hot Streak Combo Upgrade \(5\/5\)/i);
    expect(breakdown).toHaveTextContent(/\+50 Aura/i);
    expect(breakdown).toHaveTextContent(/Balance: 1,050 → 2,100 Aura/i);
    expect(screen.getByTestId('quiz-aura-total')).toHaveTextContent('+1,050 Aura');
  });
});

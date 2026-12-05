import { useState } from 'react';
import { MarketSentimentArena } from '../community/MarketSentimentArena';
import { CampaignProgress, Mission, missions, type StoryCheckpoint } from './campaign';
import { Options } from './MissionPlayer';
import { WeeklyCase, weeklyCaseKey } from './WeeklyCase';
import { PracticeWeek, Tuck } from './Tuck';
import { DAILY_AURA, dailyAwardKey, dailyLesson, localPracticeDay } from './dailyPractice';
import { STREAK_CHEST_MILESTONES } from '../aura/auraService';
import type { AuraState } from '../aura/auraTypes';
import { getStandings, goals, regions, schoolName, type StudentProfile } from '../profile/studentProfile';
import { soundFx } from '../gamification/soundFxService';
import { triggerConfetti } from '../../components/common/CelebrationConfetti';
import './campaign.css';

export type CampaignPage = 'home' | 'missions' | 'review';

type Props = {
  page: CampaignPage;
  progress: CampaignProgress;
  checkpoint?: StoryCheckpoint;
  profile: StudentProfile;
  aura: AuraState;
  storageScope?: string;
  now: number;
  onPlay: (mission: Mission) => void;
  onPage: (page: CampaignPage) => void;
  onReview: (id: string, correct: boolean) => void;
  onOpenTrade: () => void;
  onOpenAuraHub: () => void;
  onOpenDailyDrop: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
  onOpenDailyPractice: () => void;
  onWeeklyCorrect: (key: string) => void;
  onVoteAura: (points: number) => void;
};

export function HomeView({
  page, progress, checkpoint, profile, aura, storageScope, now, onPlay, onPage, onReview, onOpenTrade,
  onOpenAuraHub, onOpenDailyDrop, onOpenLeaderboard, onOpenProfile, onOpenDailyPractice, onWeeklyCorrect, onVoteAura,
}: Props) {
  const [showArena, setShowArena] = useState(true);
  const next = missions.find(({ id }) => !progress[id]);
  const completed = missions.filter(({ id }) => progress[id]).length;
  const due = missions.filter(({ id }) => (progress[id]?.reviewAt ?? Infinity) <= now);
  const nextReview = Math.min(...missions.map(({ id }) => progress[id]?.reviewAt ?? Infinity));
  const resumed = checkpoint && !progress[checkpoint.missionId] ? missions.find(({ id }) => id === checkpoint.missionId) : undefined;
  const goal = goals.find(({ id }) => id === profile.goal);
  const displayed = resumed ?? next ?? missions[0];
  const school = schoolName(profile);
  const schoolStandings = getStandings('schools', profile, aura.points);
  const mySchoolStanding = schoolStandings.find((entry) => entry.current);
  const regionLabel = regions.find(([code]) => code === profile.stateCode)?.[1] ?? 'your state';
  const nextRivalSchool = mySchoolStanding && mySchoolStanding.rank > 1
    ? schoolStandings.find((entry) => entry.rank === mySchoolStanding.rank - 1) ?? schoolStandings[0]
    : undefined;
  const auraToPass = mySchoolStanding && nextRivalSchool
    ? Math.max(1, nextRivalSchool.points - mySchoolStanding.points + 1)
    : 0;
  const streakFreezes = aura.streakFreezes ?? 0;
  const weekKey = weeklyCaseKey(now);
  const today = localPracticeDay(now);
  const dailyDone = Boolean(aura.learningAwards?.[dailyAwardKey(today)]);
  const weekly = <WeeklyCase key={weekKey} now={now} completed={Boolean(aura.learningAwards?.[weekKey])} onCorrect={onWeeklyCorrect} />;
  const nextReviewLabel = Number.isFinite(nextReview)
    ? new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(nextReview)
    : null;

  if (page === 'review') {
    return (
      <div className="fw-narrow">
        <header className="fw-page-header"><p className="fw-kicker">Practice from memory</p><h1>Quick review</h1><p>Try a different example from a mission you’ve already played.</p></header>
        <ReviewCard
          mission={due[0]}
          nextReview={nextReviewLabel}
          accountId={storageScope}
          onReview={onReview}
          onBrowse={() => onPage('missions')}
        />
        {weekly}
      </div>
    );
  }

  return (
    <div className="fw-home">
      {page === 'home' && <>
        <header className="fw-page-header">
          <p className="fw-kicker">Your money journey</p>
          <h1>Money moves.</h1>
          <p>Play through the decisions that come with your first paycheck.</p>
        </header>
        <section className="fw-daily-card" aria-labelledby="daily-home-title">
          <div className="fw-daily-art"><Tuck className="fw-tuck-home" accountId={storageScope} /></div>
          <div className="fw-daily-copy">
            <p className="fw-kicker">Daily practice with Tuck</p>
            <h2 id="daily-home-title">{dailyLesson(today).title}</h2>
            <p>{dailyDone ? 'You practiced today. A new lesson opens tomorrow.' : `A decision, a quick calculation, and a fresh example. Earn ${DAILY_AURA} Aura.`}</p>
            <button type="button" className="fw-button" onClick={onOpenDailyPractice}>{dailyDone ? 'View today’s practice' : 'Start daily practice'}</button>
          </div>
          <PracticeWeek day={today} awards={aura.learningAwards} />
          <div className="fw-streak-track" aria-label="7-Day Streak Milestone Chest Track">
            <div className="fw-streak-track-head">
              <div className="fw-streak-badges">
                <span className="fw-streak-pill">🔥 {aura.streakDays}d Streak</span>
                <span className="fw-streak-pill">🛡️ {streakFreezes} {streakFreezes === 1 ? 'Streak Shield' : 'Streak Shields'}</span>
              </div>
              <button type="button" className="fw-quiet" onClick={onOpenAuraHub}>🛍️ Aura Shop</button>
            </div>
            <ol className="fw-streak-milestones">
              {STREAK_CHEST_MILESTONES.map((milestone) => {
                const reached = aura.streakDays >= milestone.day;
                const isNext = aura.streakDays + 1 === milestone.day;
                const isHighlight = milestone.day === 3 || milestone.day === 7;
                return (
                  <li
                    key={milestone.day}
                    className="fw-streak-node"
                    data-chest={milestone.isChest || undefined}
                    data-highlight={isHighlight || undefined}
                    data-reached={reached}
                    data-next={isNext || undefined}
                  >
                    <span aria-hidden="true">
                      {reached ? '✅' : milestone.day === 7 ? '🏆' : milestone.isChest ? '🎁' : '✨'}
                    </span>
                    <strong>Day {milestone.day}</strong>
                    <span>{milestone.isChest ? milestone.label : milestone.bonusTag}</span>
                    {milestone.isChest && milestone.bonusTag && (
                      <small className="text-[10px] font-bold text-purple-700">{milestone.bonusTag}</small>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
        <div className="fw-dashboard">
          <article className="fw-hero">
            <div className="fw-hero-art" aria-hidden="true" />
            <div className="fw-hero-content">
              <p className="fw-hero-tag"><span aria-hidden="true">✦</span> {resumed ? 'In progress' : next ? 'Up next' : 'Journey complete'}</p>
              <h2>{displayed.title}</h2>
              <p>{displayed.id === 'payday' ? 'You just got paid. Rent’s due Friday. What’s your move?' : displayed.scene}</p>
              <button type="button" className="fw-button fw-button-lime" onClick={() => onPlay(displayed)}>{resumed ? 'Continue mission' : next ? 'Play mission' : 'Replay first mission'} <span aria-hidden="true">▶</span></button>
            </div>
          </article>
          <aside className="fw-dashboard-side">
            <section className="fw-panel fw-mini">
              <span className="fw-tile fw-mint" aria-hidden="true">✧</span>
              <div><h2>Your progress</h2><p>{completed} of {missions.length} missions complete</p></div>
              <progress aria-label="Missions complete" value={completed} max={missions.length} />
              <button type="button" className="fw-quiet" onClick={onOpenProfile}>{aura.points.toLocaleString()} Aura · Level {aura.level}</button>
            </section>
            <section className="fw-panel fw-mini fw-review-summary">
              <span className="fw-tile fw-peach" aria-hidden="true">◷</span>
              <div><h2>Quick review</h2><p>{due.length ? `${due.length} ready to practice` : nextReviewLabel ? `Next: ${nextReviewLabel}` : 'Finish a mission to start'}</p></div>
              <button type="button" className="fw-quiet" onClick={() => onPage('review')}>Open review</button>
            </section>
          </aside>
        </div>
        <section className="fw-campus-callout fw-panel fw-rivalry-banner" aria-label="School standings">
          <span className="fw-tile fw-lavender" aria-hidden="true">🏫</span>
          <div>
            <h2>{school && mySchoolStanding ? `${mySchoolStanding.name} · #${mySchoolStanding.rank} in ${regionLabel}` : 'School & university league'}</h2>
            <p>
              {school && mySchoolStanding
                ? nextRivalSchool
                  ? `🏫 ${mySchoolStanding.name} is #${mySchoolStanding.rank} in ${regionLabel} — +${auraToPass.toLocaleString()} Aura passes #${nextRivalSchool.rank} ${nextRivalSchool.name}!`
                  : `🏫 ${mySchoolStanding.name} is #1 in ${regionLabel} with ${mySchoolStanding.points.toLocaleString()} Aura — keep the lead!`
                : 'Pick a school in your profile to preview its state standings and rival gap.'}
            </p>
          </div>
          <div className="fw-rivalry-actions">
            <button type="button" className="fw-button fw-button-lime" onClick={() => onPage('missions')}>Climb with Missions</button>
            <button type="button" className="fw-quiet" onClick={school ? onOpenLeaderboard : onOpenProfile}>{school ? 'Open standings' : 'Choose a school'}</button>
          </div>
        </section>
      </>}

      <section className="fw-mission-section" aria-labelledby="mission-list-heading">
        <header className="fw-section-heading">
          <div>
            <p className="fw-kicker">First paycheck series</p>
            {page === 'missions' ? <h1 id="mission-list-heading">Mission map</h1> : <h2 id="mission-list-heading">Mission map</h2>}
          </div>
          <span className="fw-meta">{goal ? `Your goal: ${goal.label}` : `${missions.length} playable stories`}</span>
        </header>
        <ol className="fw-mission-grid">
          {missions.map((mission) => (
            <li key={mission.id}>
              <button type="button" className="fw-panel fw-mission-tile" onClick={() => onPlay(mission)}>
                <span className={`fw-tile fw-${mission.color}`} aria-hidden="true">{mission.icon}</span>
                <span className="fw-mission-copy"><small>{mission.skill}</small><strong>{mission.title}</strong></span>
                <span className="fw-mission-indicator" aria-label={progress[mission.id] ? 'Completed' : undefined}>{progress[mission.id] ? '✓' : <span aria-hidden="true">▶</span>}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {page === 'home' && weekly}

      {page === 'home' && <section className="fw-panel fw-extras">
        <h2>Extras</h2>
        <div className="fw-player-actions">
          <button type="button" className="fw-quiet" onClick={onOpenAuraHub}>Activity badges</button>
          <button type="button" className="fw-quiet" onClick={onOpenDailyDrop}>Demo reward</button>
          <button type="button" className="fw-quiet" aria-expanded={showArena} onClick={() => setShowArena(!showArena)}>Market sentiment demo</button>
        </div>
        {showArena && <div className="mt-4 space-y-3">
          <p className="fw-meta">This is a demo with fictional community activity.</p>
          <MarketSentimentArena storageScope={storageScope} onVoteAura={onVoteAura} />
          <button type="button" className="fw-quiet" onClick={onOpenTrade}>Open Trade Lab</button>
        </div>}
      </section>}
    </div>
  );
}

function ReviewCard({ mission, nextReview, accountId, onReview, onBrowse }: {
  mission: Mission | undefined;
  nextReview: string | null;
  accountId?: string;
  onReview: Props['onReview'];
  onBrowse: () => void;
}) {
  const [selected, setSelected] = useState<number>();
  const [result, setResult] = useState<{ correct: boolean; explanation: string }>();

  function check() {
    if (selected === undefined || !mission) return;
    const correct = selected === mission.review.answer;
    if (correct) {
      soundFx.playSuccessChord();
      triggerConfetti({ particleCount: 60 });
    } else {
      soundFx.playFailureBuzzer();
    }
    setResult({ correct, explanation: mission.review.explanation });
    onReview(mission.id, correct);
  }

  return (
    <article className="fw-panel fw-player-card">
      <div className="fw-daily-guide">
        <Tuck className="fw-tuck-guide" mood={result ? (result.correct ? 'celebrate' : 'encourage') : 'observe'} accountId={accountId} />
        <p className="fw-meta">{result ? (result.correct ? 'Sharp recall!' : 'Let’s lock that in for next time.') : 'Tuck is ready for your quick review.'}</p>
      </div>
      {result ? <>
        <h2>{result.correct ? 'Nice recall.' : 'Worth another try.'}</h2>
        <p role="status" className="fw-feedback">{result.explanation}</p>
        {mission
          ? <button type="button" className="fw-button" onClick={() => { setSelected(undefined); setResult(undefined); }}>Next review</button>
          : <button type="button" className="fw-button" onClick={onBrowse}>Browse missions</button>}
      </> : mission ? <>
        <p className="fw-kicker">{mission.skill}</p>
        <Options key={mission.id} prompt={mission.review.prompt} name="review-answer" options={mission.review.options} selected={selected} onSelect={setSelected} />
        <button type="button" className="fw-button" disabled={selected === undefined} onClick={check}>Check my answer</button>
      </> : <>
        <h2>{nextReview ? 'You’re caught up.' : 'Your reviews start here.'}</h2>
        <p className="fw-body">{nextReview ? `Next review opens ${nextReview}.` : 'Complete a mission and its first follow-up question will be ready the next day.'}</p>
        <button type="button" className="fw-button" onClick={onBrowse}>Browse missions</button>
      </>}
    </article>
  );
}

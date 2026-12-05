import { useEffect, useRef, useState } from 'react';
import { triggerConfetti } from '../../components/common/CelebrationConfetti';
import { MISSION_POINTS } from '../aura/auraService';
import { soundFx } from '../gamification/soundFxService';
import { Mission, type StoryCheckpoint } from './campaign';
import { Tuck, type TuckMood } from './Tuck';

type Props = {
  mission: Mission;
  checkpoint?: StoryCheckpoint;
  onCheckpoint: (checkpoint: StoryCheckpoint) => void;
  onComplete: (choice?: number) => void;
  onExit: () => void;
  onNext: (() => void) | undefined;
  onOpenLab: (choice: number) => void;
};

const OBSERVE_REACTIONS: Record<string, string> = {
  payday: 'Timing is everything with cash flow — notice how protecting near-term bills changes the pressure.',
  surprise: 'Every dollar in a buffer changes how much breathing room you have when surprises hit!',
  locked: 'Rates catch the eye, but access rules decide whether your cash is ready on time.',
  time: 'Watch how each year builds on the last — compounding lets time do the heavy lifting.',
  mix: 'See how concentration magnifies a single dip? Spreading bets softens the blow.',
  open: 'Yesterday’s close is history — the next open is where order types show their trade-off.',
};

type TuckBeat = {
  mood: TuckMood;
  badge: string;
  message: string;
  hintText?: string;
};

function getTuckBeat({
  mission,
  step,
  choice,
  hint,
  answer,
  checked,
  passed,
}: {
  mission: Mission;
  step: number;
  choice?: number;
  hint: boolean;
  answer?: number;
  checked: boolean;
  passed: boolean;
}): TuckBeat {
  if (step === 0) {
    if (hint) {
      return {
        mood: 'hint',
        badge: 'Tuck’s hint',
        message: choice !== undefined
          ? 'Keep this clue in mind before you reveal what happens!'
          : 'Here’s a quick clue from the sidelines before you pick!',
        hintText: mission.hint,
      };
    }
    if (choice !== undefined) {
      return {
        mood: 'perk',
        badge: 'Coach Tuck',
        message: `Locked in "${mission.choices[choice].label}". Tap Reveal the outcome to see how it plays out!`,
      };
    }
    return {
      mood: 'idle',
      badge: 'Coach Tuck',
      message: 'Check the facts above and choose your move — I’m right here if you want a hint!',
    };
  }

  if (step === 1) {
    const insight = OBSERVE_REACTIONS[mission.id] ?? 'Look closely at how that choice played out!';
    return {
      mood: 'observe',
      badge: 'Coach Tuck',
      message: `${insight} Spotlight that Takeaway above, compare the other choices, then try a new situation.`,
    };
  }

  if (step === 2) {
    if (checked && passed) {
      return {
        mood: 'celebrate',
        badge: 'Coach Tuck · Nailed it!',
        message: `Boom! You spotted how ${mission.skill.toLowerCase()} works in a brand-new scenario. Hit Finish mission to lock in your win!`,
      };
    }
    if (checked) {
      return {
        mood: 'encourage',
        badge: 'Coach Tuck · Keep going',
        message: 'Not quite that one — check the clue above, hit Try again, and take another swing!',
      };
    }
    if (answer !== undefined) {
      return {
        mood: 'perk',
        badge: 'Coach Tuck',
        message: 'Choice selected! Hit Check my answer to test your instincts.',
      };
    }
    return {
      mood: 'idle',
      badge: 'Coach Tuck',
      message: `New situation, same ${mission.skill.toLowerCase()} rule. Which option holds up best?`,
    };
  }

  return {
    mood: 'celebrate',
    badge: 'Coach Tuck · Victory!',
    message: `Way to go! You mastered "${mission.title}" and earned your ${mission.skill.toLowerCase()} badge. Ready for the next move?`,
  };
}

function TuckCompanion({ beat }: { beat: TuckBeat }) {
  return (
    <aside className="fw-tuck-companion" data-mood={beat.mood}>
      <Tuck className="fw-tuck-avatar fw-tuck-bob" mood={beat.mood} />
      <div className="fw-tuck-speech">
        <strong>{beat.badge}</strong>
        <p>{beat.message}</p>
        {beat.hintText && <p className="fw-tuck-hint-box" role="status">{beat.hintText}</p>}
      </div>
    </aside>
  );
}

export function MissionPlayer({ mission, checkpoint, onCheckpoint, onComplete, onExit, onNext, onOpenLab }: Props) {
  const [step, setStep] = useState(checkpoint?.step ?? 0);
  const [choice, setChoice] = useState(checkpoint?.choice);
  const [answer, setAnswer] = useState<number>();
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const passed = checked && answer === mission.transfer.answer;
  const tuckBeat = getTuckBeat({ mission, step, choice, hint, answer, checked, passed });

  useEffect(() => { heading.current?.focus(); }, [step]);

  function advance() {
    const next = step + 1;
    if (step === 0) {
      soundFx.playTactileClick();
      soundFx.playCoinPing();
    } else if (step === 1) {
      soundFx.playTactileClick();
    }
    setStep(next);
    if (next <= 2) onCheckpoint({ missionId: mission.id, step: next, choice });
  }

  function checkTransfer() {
    if (answer === undefined) return;
    const isCorrect = answer === mission.transfer.answer;
    setChecked(true);
    if (isCorrect) {
      soundFx.playSuccessChord();
      triggerConfetti({ particleCount: 70 });
    } else {
      soundFx.playFailureBuzzer();
    }
  }

  function finishMission() {
    soundFx.playLevelUpChime();
    triggerConfetti({ particleCount: 95 });
    onComplete(choice);
    advance();
  }

  return (
    <div className="fw-player">
      <div className="fw-player-top">
        <button type="button" className="fw-quiet" onClick={() => { soundFx.playTactileClick(); onExit(); }}>{step === 3 ? 'Exit mission' : 'Save and exit'}</button>
        <span className="fw-meta">{mission.skill} · {Math.min(step + 1, 3)} of 3</span>
      </div>
      <div className="fw-step-meter" aria-hidden="true">
        {['Decide', 'Observe', 'Apply'].map((label, index) => (
          <span key={label} data-active={step >= index}>{label}</span>
        ))}
      </div>
      <article className="fw-panel fw-player-card fw-story-card" key={step}>
        <span className={`fw-tile fw-${mission.color}`} aria-hidden="true">{mission.icon}</span>
        {step === 0 && <>
          <h1 ref={heading} tabIndex={-1}>{mission.title}</h1>
          <p className="fw-body">{mission.scene}</p>
          <dl className="fw-facts">{mission.facts.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}</dl>
          <Options prompt={mission.prompt} name="mission-choice" options={mission.choices.map((item) => item.label)} selected={choice} onSelect={(value) => {
            soundFx.playTactileClick();
            soundFx.playCoinPing();
            setChoice(value);
            onCheckpoint({ missionId: mission.id, step, choice: value });
          }} />
          <TuckCompanion beat={tuckBeat} />
          <div className="fw-player-actions">
            <button type="button" className="fw-button" disabled={choice === undefined} onClick={advance}>Reveal the outcome</button>
            <button type="button" className="fw-quiet" aria-expanded={hint} onClick={() => { soundFx.playTactileClick(); setHint(!hint); }}>Get a hint</button>
          </div>
        </>}
        {step === 1 && choice !== undefined && <>
          <h1 ref={heading} tabIndex={-1}>Here’s what happened.</h1>
          <p className="fw-meta">Your choice · {mission.choices[choice].label}</p>
          <p className="fw-body">{mission.choices[choice].outcome}</p>
          <div className="fw-feedback"><strong>Takeaway</strong><p>{mission.takeaway}</p></div>
          <details className="fw-compare" onToggle={(event) => {
            if (event.currentTarget.open) soundFx.playTactileClick();
          }}>
            <summary>Compare the other choices</summary>
            {mission.choices.filter((_, index) => index !== choice).map((item) => (
              <div key={item.label}><strong>{item.label}</strong><p>{item.outcome}</p></div>
            ))}
          </details>
          <TuckCompanion beat={tuckBeat} />
          <div className="fw-player-actions"><button type="button" className="fw-button" onClick={advance}>Try a new situation</button></div>
        </>}
        {step === 2 && <>
          <h1 ref={heading} tabIndex={-1}>Can you use it somewhere else?</h1>
          <Options prompt={mission.transfer.prompt} name="mission-transfer" options={mission.transfer.options} selected={answer} disabled={checked} onSelect={(value) => {
            soundFx.playTactileClick();
            setAnswer(value);
          }} />
          {checked && <div role="status" className={`fw-feedback ${passed ? 'fw-mint' : 'fw-peach'}`}>
            <strong>{passed ? 'You got it.' : 'Take another look.'}</strong><p>{mission.transfer.explanation}</p>
          </div>}
          <TuckCompanion beat={tuckBeat} />
          <div className="fw-player-actions">
            {!checked && <button type="button" className="fw-button" disabled={answer === undefined} onClick={checkTransfer}>Check my answer</button>}
            {checked && !passed && <button type="button" className="fw-button" onClick={() => { soundFx.playTactileClick(); setChecked(false); setAnswer(undefined); }}>Try again</button>}
            {passed && <button type="button" className="fw-button" onClick={finishMission}>Finish mission</button>}
          </div>
        </>}
        {step === 3 && <>
          <h1 ref={heading} tabIndex={-1}>Mission complete.</h1>
          <div className="fw-story-badge">
            <span aria-hidden="true">✦</span>
            <span>{mission.skill} Badge · +{MISSION_POINTS} Aura</span>
          </div>
          <p className="fw-body">You applied {mission.skill.toLowerCase()} to a new situation. You can see when your follow-up opens in Quick review.</p>
          <div className="fw-feedback fw-mint">{mission.takeaway}</div>
          <TuckCompanion beat={tuckBeat} />
          <div className="fw-player-actions">
            {onNext && <button type="button" className="fw-button" onClick={() => { soundFx.playTactileClick(); onNext(); }}>Play next mission</button>}
            <button type="button" className={onNext ? 'fw-quiet' : 'fw-button'} onClick={() => { soundFx.playTactileClick(); onOpenLab(choice ?? 0); }}>{mission.labLabel}</button>
          </div>
        </>}
      </article>
    </div>
  );
}

export function Options({ prompt, name, options, selected, onSelect, disabled }: {
  prompt: string;
  name: string;
  options: string[];
  selected?: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="fw-options" disabled={disabled}>
      <legend>{prompt}</legend>
      {options.map((option, index) => (
        <label key={option} data-selected={selected === index}>
          <input type="radio" name={name} checked={selected === index} onChange={() => onSelect(index)} />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}

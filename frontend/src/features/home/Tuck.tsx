import { useEffect, useState } from 'react';
import tuck from './tuck-mascot.png';
import { practiceWeek } from './dailyPractice';
import { loadAuraState } from '../aura/auraService';
import type { TuckSkinId } from '../aura/auraTypes';
import { learnerStorageKey } from '../practiceStorage';

export type TuckMood = 'idle' | 'perk' | 'hint' | 'observe' | 'celebrate' | 'encourage';

const VALID_SKINS = new Set<TuckSkinId>(['default', 'tuck-shades', 'tuck-hoodie', 'tuck-crown']);

function readEquippedTuckSkin(accountId?: string): TuckSkinId {
  const scope = accountId ?? 'guest';
  const hasScopedEntry =
    typeof window !== 'undefined' &&
    window.localStorage?.getItem(learnerStorageKey('ai4good_aura_state_v1', scope)) !== null;
  const state = hasScopedEntry ? loadAuraState(scope) : loadAuraState();
  return state.equippedTuckSkin && VALID_SKINS.has(state.equippedTuckSkin) ? state.equippedTuckSkin : 'default';
}

export function Tuck({
  className,
  mood,
  skin,
  accountId,
}: {
  className?: string;
  mood?: TuckMood;
  skin?: TuckSkinId;
  accountId?: string;
}) {
  const [storedSkin, setStoredSkin] = useState<TuckSkinId>(() => readEquippedTuckSkin(accountId));

  useEffect(() => {
    const syncSkin = () => setStoredSkin(readEquippedTuckSkin(accountId));
    syncSkin();
    window.addEventListener('storage', syncSkin);
    window.addEventListener('ai4good:aura-updated', syncSkin);
    return () => {
      window.removeEventListener('storage', syncSkin);
      window.removeEventListener('ai4good:aura-updated', syncSkin);
    };
  }, [accountId]);

  const activeSkin: TuckSkinId = skin ?? storedSkin;

  return (
    <span
      className={['relative inline-block fw-tuck-wrap', className].filter(Boolean).join(' ')}
      data-mood={mood}
      data-tuck-skin={activeSkin}
      aria-hidden="true"
    >
      <img className="fw-tuck-img" src={tuck} width={480} height={439} alt="" />
      {activeSkin === 'tuck-shades' && (
        <span className="fw-tuck-skin fw-tuck-skin-shades" data-skin="tuck-shades">
          <svg viewBox="0 0 120 44" className="fw-tuck-shades-svg" fill="none">
            <path
              d="M8 14h42c3 0 5 2 5 5l-3 14c-1 5-6 8-13 8H20c-7 0-11-4-12-10L5 19c0-3 1-5 3-5Z"
              fill="#1b1433"
              stroke="#a78bfa"
              strokeWidth="3.5"
            />
            <path
              d="M70 14h42c2 0 3 2 3 5l-3 12c-1 6-5 10-12 10H81c-7 0-12-3-13-8l-3-14c0-3 2-5 5-5Z"
              fill="#1b1433"
              stroke="#a78bfa"
              strokeWidth="3.5"
            />
            <path d="M52 17c5-3 11-3 16 0" stroke="#c4b5fd" strokeWidth="3.5" strokeLinecap="round" />
            <path
              d="M16 19l12 14M28 19l10 11M78 19l12 14M90 19l10 11"
              stroke="#c4b5fd"
              strokeOpacity="0.45"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
      {activeSkin === 'tuck-hoodie' && (
        <span className="fw-tuck-skin fw-tuck-skin-hoodie" data-skin="tuck-hoodie">
          <span className="fw-tuck-hoodie-collar" />
          <span className="fw-tuck-hoodie-pill">🧥 Founder</span>
        </span>
      )}
      {activeSkin === 'tuck-crown' && (
        <span className="fw-tuck-skin fw-tuck-skin-crown" data-skin="tuck-crown">
          <span className="fw-tuck-crown-icon">👑</span>
        </span>
      )}
    </span>
  );
}

export function PracticeWeek({ day, awards }: { day: number; awards?: Record<string, number> }) {
  const week = practiceWeek(day, awards);
  const count = week.filter((slot) => slot.complete).length;
  return (
    <div className="fw-practice-week">
      <p><strong>{count} {count === 1 ? 'day' : 'days'} practiced this week</strong><span>{count >= 3 ? 'Weekly goal reached' : 'Weekly goal: 3 days'}</span></p>
      <ol aria-label="Practice days this week">
        {week.map(({ date, label, complete, today }) => (
          <li key={date} data-done={complete} aria-current={today ? 'date' : undefined}>
            <span>{label}</span>
            <span aria-hidden="true">{complete ? '✓' : '·'}</span>
            <span className="sr-only">{complete ? 'Practiced' : 'Open'}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

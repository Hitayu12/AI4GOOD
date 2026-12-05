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
      <img className="fw-tuck-img" src={tuck} width={480} height={438} alt="" />
      {activeSkin !== 'default' && (
        <svg className="fw-tuck-skin" data-skin={activeSkin} viewBox="0 0 480 438" fill="none">
          {activeSkin === 'tuck-shades' && (
            <>
              <path
                d="m242 114-18-9m76 6q8-14 24-18"
                stroke="#a78bfa"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M243 109c11-7 26-13 40-14 8-1 14 3 17 10l7 14c5 10-1 19-11 23l-24 8c-12 4-22-2-26-13l-7-16c-2-5-1-9 4-12ZM326 78c5-5 12-11 18-12 5-1 9 3 12 8l10 16c3 5 0 10-6 13l-13 6c-8 3-14-1-18-8l-7-12c-3-5-1-8 4-11Z"
                fill="#1b1433"
                stroke="#a78bfa"
                strokeWidth="6"
              />
              <path
                d="m251 116 24 17m-12-23 17 12m50-41 17 12m-9-16 12 9"
                stroke="#c4b5fd"
                strokeOpacity="0.45"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </>
          )}
          {activeSkin === 'tuck-hoodie' && (
            <>
              <path
                d="M263 177c17 12 46 7 64-9 15 3 22 18 22 36l-13 34c-2 30 8 65-9 91-19 16-49 21-75 14-6-10-4-22 0-33 9-18 17-35 20-52 12-10 12-21 4-30-8-8-19-9-33-6l-18 3c2-21 17-37 38-48Z"
                fill="#39305e"
                stroke="#2a204b"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path
                d="M247 186c15 13 29 17 43 15-9-5-18-13-23-23a46 46 0 0 1-20 8Zm49 14c13-4 25-12 36-25l-6-6c-9 10-18 14-27 18l-3 13Z"
                fill="#7260ac"
              />
              <path
                d="M282 205l3 21m16-24-2 19m-38 110c21 5 42 0 61-9"
                stroke="#a996e7"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path d="m294 282 29-8 1 22c-7 9-20 13-34 11l4-25Z" fill="#4f4080" stroke="#2a204b" strokeWidth="3" />
              <path
                d="M320 182c-2 16-13 36-24 54-12 23-24 40-48 54"
                stroke="#79951f"
                strokeWidth="21"
                strokeLinecap="round"
              />
              <path
                d="M320 182c-2 16-13 36-24 54-12 23-24 40-48 54"
                stroke="#cde63e"
                strokeWidth="15"
                strokeLinecap="round"
              />
              <rect x="285" y="225" width="23" height="16" rx="3" transform="rotate(31 296 233)" fill="#cde63e" stroke="#4a5226" strokeWidth="5" />
            </>
          )}
          {activeSkin === 'tuck-crown' && (
            <>
              <path
                d="m223 10 24 16 23-23 16 28 29-12-11 31c-26 9-51 6-76-5l-5-35Z"
                fill="#ffc94f"
                stroke="#885120"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path d="M228 35c25 12 53 15 80 6l-4 9c-26 9-51 6-76-5v-10Z" fill="#e7932b" />
              <path className="fw-tuck-crown-glint" d="M231 19l17 12 20-21m-34 31c22 9 45 12 66 5" stroke="#fff3aa" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m270 29 7 8-8 8-7-9 8-7Z" fill="#a75ded" stroke="#754487" strokeWidth="2" />
            </>
          )}
        </svg>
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

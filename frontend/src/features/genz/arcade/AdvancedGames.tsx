import { useEffect, useRef, useState } from 'react';
import { BellOff, BookOpen, Shield, Sparkles, Star, Zap } from 'lucide-react';
import { useProfile } from '@/store/onboarding-preview.store';
import { chooseQuestions } from '../knowledge/questions';
import { Quiz, type Attempt } from '../knowledge/Quiz';
import { serverDeck, useGameRound } from '@/features/gamification/game-round-api';
import './arcade.css';

export type AdvancedTitle = '3D Skill Runner' | 'Battle the Doomscroll Dragon';

export function AdvancedGame({
  title,
  paused,
  finish,
}: {
  title: AdvancedTitle;
  paused: boolean;
  finish: (attempts: Attempt[]) => void;
}) {
  return title === '3D Skill Runner' ? (
    <SkillRunner paused={paused} finish={finish} />
  ) : (
    <DragonBattle finish={finish} />
  );
}

function SkillRunner({
  paused,
  finish,
}: {
  paused: boolean;
  finish: (attempts: Attempt[]) => void;
}) {
  const path = useProfile((state) => state.profile.path);
  const verification = useGameRound();
  const [deck] = useState(() =>
    verification?.round ? serverDeck(verification.round) : chooseQuestions(path ? 'Career concepts' : 'Programming', path, false).slice(0, 5),
  );
  const [mode, setMode] = useState<'runner' | 'quiz'>();
  const [phase, setPhase] = useState<'run' | 'gate' | 'review'>('run');
  const [lane, setLane] = useState(1);
  const [miss, setMiss] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [last, setLast] = useState<Attempt>();
  const laneRef = useRef(1);
  const gesture = useRef<number | undefined>(undefined);
  const index = attempts.length;
  const question = deck[index];
  const hazard = (index * 2) % 3;
  const stars = attempts.filter(({ question, choice }) => choice === question.correct).length;
  const shift = (amount: number) => {
    laneRef.current = Math.max(0, Math.min(2, laneRef.current + amount));
    setLane(laneRef.current);
  };
  useEffect(() => {
    if (mode !== 'runner' || phase !== 'run' || paused) return;
    const timer = window.setTimeout(
      () => {
        setMiss(laneRef.current === hazard);
        setPhase('gate');
      },
      last && last.choice === last.question.correct ? 2150 : 3050,
    );
    return () => window.clearTimeout(timer);
  }, [mode, phase, paused, hazard, last]);
  const advance = (entry: Attempt) => {
    const next = [...attempts, entry];
    if (next.length >= deck.length) {
      finish(next);
      return;
    }
    setAttempts(next);
    setLast(entry);
    setMiss(false);
    setPhase('run');
  };

  if (!mode)
    return (
      <section className="arena-mode stack">
        <h3>Choose your play style</h3>
        <p>Run a short three-lane course, or answer the same questions at your own pace.</p>
        <div className="workspace-actions">
          <button type="button" className="btn-primary" onClick={() => setMode('runner')}>
            Start Skill Runner
          </button>
          <button type="button" className="btn-secondary" onClick={() => setMode('quiz')}>
            Untimed quiz alternative
          </button>
        </div>
      </section>
    );
  if (!question) return null;
  if (mode === 'quiz') return <Quiz key={index} question={question} onNext={advance} />;

  return (
    <section className="stack">
      <div
        tabIndex={0}
        className="runner-world"
        aria-label="Runner controls, arrow keys or A and D"
        data-run={phase === 'run' && !paused}
        data-boost={!!last && last.choice === last.question.correct}
        onPointerDown={(event) => {
          gesture.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (gesture.current !== undefined && Math.abs(event.clientX - gesture.current) > 24)
            shift(Math.sign(event.clientX - gesture.current));
          gesture.current = undefined;
        }}
        onKeyDown={(event) => {
          if (paused) return;
          if (['ArrowLeft', 'a', 'A', 'ArrowRight', 'd', 'D'].includes(event.key)) {
            event.preventDefault();
            shift(['ArrowLeft', 'a', 'A'].includes(event.key) ? -1 : 1);
          }
          if (event.key === 'Enter' && phase === 'gate' && question.options[lane]) {
            event.preventDefault();
            setPhase('review');
          }
        }}
      >
        <span className="runner-sun" aria-hidden="true" />
        <div className="runner-track" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className="runner-portal" aria-hidden="true">
          <Sparkles />
        </span>
        {phase === 'run' && (
          <span aria-hidden="true" className="runner-obstacle" data-lane={hazard}>
            <BellOff />
          </span>
        )}
        <span className="runner-player" data-lane={lane} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <p>
        <Star size={16} aria-hidden="true" /> {stars} knowledge stars · Gate {index + 1} of{' '}
        {deck.length}
      </p>
      <div className="workspace-actions">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => shift(-1)}
          disabled={lane === 0}
        >
          Move left
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => shift(1)}
          disabled={lane === 2}
        >
          Move right
        </button>
        <span>Lanes {lane + 1} of 3</span>
      </div>
      {phase === 'run' && (
        <p>Notification obstacle ahead in lane {hazard + 1}. Swipe or move to a clear lane.</p>
      )}
      {phase === 'review' && <p role="status">You selected the answer in lane {lane + 1}.</p>}
      {phase !== 'run' && (
        <>
          {miss && (
            <p>
              You reached the gate after a notification bump. Refocus and take the question at your
              own pace.
            </p>
          )}
          <Quiz
            key={index + '-' + phase}
            question={question}
            initialChoice={phase === 'review' ? lane : undefined}
            onNext={advance}
          />
        </>
      )}
    </section>
  );
}

const cards = [
  { name: 'Logic Strike', Icon: Zap },
  { name: 'Knowledge Blast', Icon: Sparkles },
  { name: 'Focus Shield', Icon: Shield },
  { name: 'Memory Power', Icon: BookOpen },
  { name: 'Concept Combo', Icon: Star },
];

function DragonArt() {
  return (
    <svg className="arena-dragon" viewBox="0 0 260 180" aria-hidden="true">
      <ellipse cx="138" cy="162" rx="95" ry="13" fill="var(--arena-lavender)" />
      <path
        d="M136 120c-31-29-60-56-100-67 24 32 23 57 15 84l46-11 31 18"
        fill="var(--arena-rose)"
        stroke="var(--arena-plum)"
        strokeWidth="4"
      />
      <path
        d="M146 122c28-34 62-49 98-55-20 19-29 35-30 62l-27-11-28 25"
        fill="var(--arena-rose)"
        stroke="var(--arena-plum)"
        strokeWidth="4"
      />
      <path d="M128 144c34 21 83 13 95-13 4 24-30 37-69 31" fill="var(--arena-plum)" />
      <path
        d="M96 127c0-35 21-61 47-61 28 0 45 29 45 56 0 31-24 39-48 39-22 0-44-9-44-34Z"
        fill="var(--arena-lavender)"
        stroke="var(--arena-plum)"
        strokeWidth="4"
      />
      <path
        d="m127 69-16-18-4 24m66-5 19-12-4 22"
        fill="var(--arena-rose)"
        stroke="var(--arena-plum)"
        strokeWidth="4"
      />
      <path
        d="M103 98c-2-26 19-46 43-46 25 0 45 20 43 44-2 22-22 28-42 28-20 0-43-7-44-26Z"
        fill="var(--arena-lavender)"
        stroke="var(--arena-plum)"
        strokeWidth="4"
      />
      <ellipse cx="132" cy="94" rx="5" ry="8" fill="var(--arena-text)" />
      <ellipse cx="164" cy="94" rx="5" ry="8" fill="var(--arena-text)" />
      <path
        d="M140 107q9 7 16 0"
        fill="none"
        stroke="var(--arena-plum)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="m78 30 3 8 8 3-8 3-3 8-3-8-8-3 8-3Zm117 4 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"
        fill="var(--arena-orange)"
      />
    </svg>
  );
}

function DragonBattle({ finish }: { finish: (attempts: Attempt[]) => void }) {
  const path = useProfile((state) => state.profile.path);
  const [difficulty, setDifficulty] = useState<'steady' | 'challenge'>();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [streak, setStreak] = useState(0);
  const [shield, setShield] = useState(0);
  const [attack, setAttack] = useState(0);
  const [update, setUpdate] = useState('');
  const verification = useGameRound();
  const [opening, setOpening] = useState(false);
  const start = (mode: 'steady' | 'challenge') => {
    if (!verification) { setDifficulty(mode); return; }
    setOpening(true);
    void verification.start({
      topic: path ? 'Career concepts' : 'Logical reasoning',
      path,
      advanced: mode === 'challenge',
    }).then(() => setDifficulty(mode)).catch(() => undefined).finally(() => setOpening(false));
  };
  if (!difficulty)
    return (
      <div className="stack">
        <h3>Challenge the Doomscroll Dragon</h3>
        <p>Answer questions to earn attack cards. Every turn is untimed.</p>
        <div className="workspace-actions">
          <button type="button" className="btn-primary" disabled={opening} onClick={() => start('steady')}>
            Start beginner battle
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={opening}
            onClick={() => start('challenge')}
          >
            Start advanced battle
          </button>
        </div>
      </div>
    );
  const deck = verification?.round ? serverDeck(verification.round) : chooseQuestions(
    path ? 'Career concepts' : 'Logical reasoning',
    path,
    difficulty === 'challenge',
  );
  const goal = difficulty === 'challenge' ? 7 : 4;
  const question = deck[attempts.length % deck.length]!;
  return (
    <section className="stack">
      <div className="arena-battle">
        <DragonArt />
        <div className="stack">
          <h3>Doomscroll Dragon</h3>
          <progress
            aria-label="Dragon shield remaining"
            value={Math.max(0, goal - shield)}
            max={goal}
          />
          <p>
            Turn {attempts.length + 1} · {streak} correct in a row
          </p>
        </div>
      </div>
      {update && (
        <p className="arena-battle-note" role="status">
          {update}
        </p>
      )}
      <div className="workspace-actions" aria-label="Select an attack card">
        {cards.map(({ name, Icon }, index) => (
          <button
            className="btn-secondary"
            type="button"
            key={name}
            aria-pressed={attack === index}
            onClick={() => setAttack(index)}
          >
            <Icon size={15} aria-hidden="true" /> {name}
          </button>
        ))}
      </div>
      <Quiz
        key={attempts.length}
        question={question}
        attack={attack}
        onNext={(entry) => {
          const correct = entry.choice === entry.question.correct;
          const nextStreak = correct ? streak + 1 : 0;
          const combo = nextStreak > 0 && nextStreak % 3 === 0;
          const usedAttack = entry.attack ?? attack;
          const hits = correct ? (combo ? 3 : usedAttack === 0 || usedAttack === 4 ? 2 : 1) : 0;
          const next = [...attempts, entry];
          const total = shield + hits;
          setAttempts(next);
          setShield(total);
          setStreak(nextStreak);
          setUpdate(
            correct
              ? (combo ? 'Ultimate Combo! ' : cards[attack]!.name + '! ') +
                  hits +
                  ' shield points cleared.'
              : 'Keep practicing. Review the explanation before the next turn.',
          );
          if (total >= goal || next.length >= deck.length + 2) finish(next);
        }}
      />
    </section>
  );
}

import { motion } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, planSchema } from '@/features/workspace/timetable';
import { learningTrackKey } from '../mochi/learningCatalog';
import { useState } from 'react';
import { serverDeck, useGameRound } from '@/features/gamification/game-round-api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useProfile } from '@/store/onboarding-preview.store';
import { chooseQuestions, topics, type Question, type Topic } from './questions';
import { Quiz, type Attempt } from './Quiz';
import { Flyer } from './Flyer';
import './knowledge.css';

export type KnowledgeTitle = 'Snakes & Ladders' | 'Knowledge Flyer' | 'Cloud Jump Trivia';
type RunProps = { deck: Question[]; finish: (items: Attempt[]) => void; paused: boolean };

export function KnowledgeGame({
  title,
  finish,
  arcadePaused,
}: {
  title: KnowledgeTitle;
  arcadePaused?: boolean;
  finish: (items: Attempt[]) => void;
}) {
  const selectedPath = useProfile((state) => state.profile.path);
  const [params] = useSearchParams();
  const approved = useWorkspace('timetable', planSchema, emptyPlan).value;
  const planned =
    params.get('topic') === 'career' ? learningTrackKey(approved.settings.goal ?? '') : undefined;
  const path = planned === 'ml' ? 'data' : (planned ?? selectedPath);
  const [topic, setTopic] = useState<Topic>(
    path || params.get('topic') === 'career' ? 'Career concepts' : 'General knowledge',
  );
  const [advanced, setAdvanced] = useState(false);
  const [deck, setDeck] = useState<Question[]>();
  const [paused, setPaused] = useState(false);
  const verification = useGameRound();
  const [starting, setStarting] = useState(false);
  if (!deck)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (starting) return;
          if (!verification) {
            setDeck(chooseQuestions(topic, path, advanced));
            setPaused(false);
            return;
          }
          setStarting(true);
          void verification.start({ topic, path, advanced })
            .then((round) => { setDeck(serverDeck(round)); setPaused(false); })
            .catch(() => undefined).finally(() => setStarting(false));
        }}
      >
        <div className="workspace-group">
          <label className="field">
            Question category
            <select
              aria-label="Question category"
              value={topic}
              onChange={(e) => setTopic(e.target.value as Topic)}
            >
              {topics.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Difficulty
            <select
              aria-label="Difficulty"
              value={advanced ? 'advanced' : 'beginner'}
              onChange={(e) => setAdvanced(e.target.value === 'advanced')}
            >
              <option value="beginner">Beginner</option>
              <option value="advanced">Advanced practice</option>
            </select>
          </label>
        </div>
        <button type="submit" className="btn-primary self-start" disabled={starting}>
          {starting ? 'Opening round?' : 'Start game'}
        </button>
      </form>
    );
  const props = { deck, finish, paused: arcadePaused ?? paused };
  return (
    <div className="stack">
      <div className="workspace-actions">
        {arcadePaused === undefined && (
          <button type="button" className="btn-secondary" onClick={() => setPaused(!paused)}>
            {paused ? 'Resume game' : 'Pause game'}
          </button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button type="button" className="btn-secondary">
              Restart game
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restart this game?</AlertDialogTitle>
              <AlertDialogDescription>Your current run will be cleared.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep playing</AlertDialogCancel>
              <AlertDialogAction onClick={() => setDeck(undefined)}>Restart</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {paused && <p role="status">Game paused.</p>}
      {title === 'Snakes & Ladders' ? (
        <Board {...props} />
      ) : title === 'Cloud Jump Trivia' ? (
        <Clouds {...props} />
      ) : (
        <Flyer {...props} />
      )}
    </div>
  );
}

const ladders: Record<number, number> = {
  4: 18,
  13: 31,
  24: 43,
  35: 53,
  48: 66,
  62: 78,
  74: 89,
  86: 96,
};
const snakes: Record<number, number> = { 21: 8, 38: 25, 55: 41, 71: 58, 84: 70, 94: 79 };
const cells = Array.from({ length: 10 }, (_, index) => {
  const offset = (9 - index) * 10;
  const row = Array.from({ length: 10 }, (_, i) => offset + i + 1);
  return index % 2 === 0 ? row.reverse() : row;
}).flat();

function Board({ deck, finish, paused }: RunProps) {
  const [cell, setCell] = useState(1);
  const [die, setDie] = useState(0);
  const [turn, setTurn] = useState(0);
  const [checkpoint, setCheckpoint] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [status, setStatus] = useState('Roll the dice to begin.');
  const dice = useGameRound()?.round?.dice;
  function roll() {
    if (dice && turn >= dice.length) { setStatus('Restart to begin another board round.'); return; }
    const value = dice?.[turn] ?? (1 + Math.floor(Math.random() * 6));
    const next = Math.min(100, cell + value);
    setDie(value);
    setCell(next);
    setTurn(turn + 1);
    setStatus('Rolled ' + value + ' and reached ' + next + '.');
    if (ladders[next] || snakes[next] || next === 100 || (turn + 1) % 4 === 0) setCheckpoint(true);
  }
  return (
    <div className="stack">
      <p>
        Roll through 100 squares. Correct answers unlock ladders. On snake squares, a correct answer
        lets you stay.
      </p>
      <div className="knowledge-board" aria-label="100-square knowledge board">
        {cells.map((number) => (
          <span
            key={number}
            data-active={number === cell}
            data-special={ladders[number] ? 'ladder' : snakes[number] ? 'snake' : undefined}
          >
            {number}
            <i aria-hidden="true">
              {number === cell ? (
                <motion.b key={cell} layoutId="knowledge-token" transition={{ duration: 0.22 }}>
                  ●
                </motion.b>
              ) : ladders[number] ? (
                '↗'
              ) : snakes[number] ? (
                '↘'
              ) : (
                ''
              )}
            </i>
          </span>
        ))}
      </div>
      <p role="status">{status}</p>
      <div hidden={paused}>
        {checkpoint ? (
          <Quiz
            key={turn}
            question={deck[attempts.length % deck.length]!}
            onNext={(attempt) => {
              const next = [...attempts, attempt];
              setAttempts(next);
              setCheckpoint(false);
              const correct = attempt.choice === attempt.question.correct;
              const destination = (correct ? ladders[cell] : snakes[cell]) ?? cell;
              setCell(destination);
              setStatus(
                destination === cell
                  ? 'Stay on square ' + cell + '.'
                  : (destination > cell ? 'Climb to ' : 'Slide to ') + destination + '.',
              );
              if (cell === 100) finish(next);
            }}
          />
        ) : (
          <div className="workspace-actions">
            <button className="btn-primary" type="button" onClick={roll}>
              Roll dice
            </button>
            {die > 0 && (
              <span key={turn} className="knowledge-die" aria-hidden="true">
                {['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][die - 1]}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Clouds({ deck, finish, paused }: RunProps) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [step, setStep] = useState(0);
  return (
    <div className="stack knowledge-sky">
      <p>Pick an answer cloud to advance. Read each explanation at your own pace.</p>
      <progress value={step} max={deck.length} aria-label="Cloud journey progress" />
      <p>
        {attempts.filter((item) => item.choice === item.question.correct).length} correct ·{' '}
        {deck.length - step} checkpoints ahead
      </p>
      <div hidden={paused}>
        <Quiz
          key={attempts.length}
          question={deck[step]!}
          clouds
          onNext={(attempt) => {
            const next = [...attempts, attempt];
            const advance = attempt.choice === attempt.question.correct;
            if (advance && step + 1 === deck.length) finish(next);
            else {
              setAttempts(next);
              if (advance) setStep(step + 1);
            }
          }}
        />
      </div>
    </div>
  );
}

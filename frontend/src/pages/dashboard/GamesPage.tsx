import { lazy, Suspense, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { accountError, accountKey } from '@/features/auth/account-api';
import {
  finishGameRound, GameRoundContext, gradeGameAnswer, revealGameCard, serverDeck, startGameRound, useGameRound,
  type Round, type RoundOptions,
} from '@/features/gamification/game-round-api';
import { Quiz } from '@/features/genz/knowledge/Quiz';
import type { Attempt } from '@/features/genz/knowledge/Quiz';
import { Sudoku, ReactionGame } from '@/features/genz/BrainGames';
import { buddyChime } from '@/features/genz/audio';
import { localDayKey } from '@/features/workspace/timetable';
import { useGenZ } from '@/features/genz/useGenZWorkspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { useRewards } from '@/store/gamification-preview.store';
import { notifyRecordedActivity } from '@/features/gamification/reward-api';
import { Check, Gamepad2, Sparkles, Zap } from 'lucide-react';
import { ArcadeGate, ArcadeStatus } from '@/features/genz/arcade/ArcadeGate';
import '@/features/genz/arcade/arcade.css';
import { useWorkspace } from '@/features/auth/workspace';
import { useProfile } from '@/store/onboarding-preview.store';
import {
  flashcards,
  gameDescriptions,
  gameLink,
  gameRoutes,
  gameNames,
  gamesSchema,
  questions,
  recommendGames,
  type Game,
  type GameResults,
} from '@/features/workspace/games';

const KnowledgeGame = lazy(() =>
  import('@/features/genz/knowledge/KnowledgeGame').then((module) => ({
    default: module.KnowledgeGame,
  })),
);
const AdvancedGame = lazy(() =>
  import('@/features/genz/arcade/AdvancedGames').then((module) => ({
    default: module.AdvancedGame,
  })),
);
const advanced = ['3D Skill Runner', 'Battle the Doomscroll Dragon'] as const;
const featured = ['Snakes & Ladders', 'Knowledge Flyer', 'Cloud Jump Trivia'] as const;
const emptyResults: GameResults = {};

export function GamesPage() {
  const { game: slug } = useParams();
  const previewGenZ = useGenZ();
  const { account } = useWorkspaceSync();
  const genZ = account ? account.experience === 'genZ' : previewGenZ;
  const available = gameNames[gameRoutes.findIndex((value) => value === slug)];
  const choice = !genZ && advanced.some((game) => game === available) ? undefined : available;
  return (
    <GamesHub key={`${account?.email ?? 'guest'}:${slug ?? 'hub'}`}
      initial={choice} invalid={!!slug && !choice} genZ={genZ} owner={account?.email} />
  );
}

function GamesHub({ initial, invalid, genZ, owner }: { initial?: Game; invalid: boolean; genZ: boolean; owner?: string }) {
  const { award, points } = useRewards();
  const query = useQueryClient();
  const liveRound = useRef<Round>(undefined);
  const answerIndex = useRef(0);
  const saving = useRef(false);
  const [registeredRound, setRegisteredRound] = useState<Round>();
  const [roundError, setRoundError] = useState('');
  const [openingRound, setOpeningRound] = useState(false);
  const [pendingResult, setPendingResult] = useState<{ moves?: number[]; answers?: Attempt[] }>();
  const [earned, setEarned] = useState<number>();

  const profile = useProfile((state) => state.profile);
  const workspace = useWorkspace('games', gamesSchema, emptyResults);
  const [game, setGame] = useState<Game | undefined>(initial);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState<number>();
  const [completedAt, setCompletedAt] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const dayKey = localDayKey(new Date());
  const challenge =
    gameNames[
      (new Date().getFullYear() * 366 + new Date().getMonth() * 31 + new Date().getDate()) %
        gameNames.length
    ]!;
  const playedDays = new Set(
    Object.values(workspace.value).flatMap((result) => result?.days ?? []),
  );
  const day = new Date();
  if (!playedDays.has(dayKey)) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (playedDays.has(localDayKey(day))) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }
  const suggested = recommendGames(profile.previewExperience, profile.interests);
  const practiceOnly = game === 'Reaction Time' || game === 'Knowledge Flashcards';
  const controlled = Boolean(owner && !practiceOnly);
  const customStart = game === 'Battle the Doomscroll Dragon' || featured.some((title) => title === game);
  const openRound = async (lease?: string, options: RoundOptions = {}) => {
    if (!owner || !game) throw new Error('Sign in to start a verified round.');
    setOpeningRound(true);
    setRoundError('');
    try {
      const route = gameRoutes[gameNames.indexOf(game)]!;
      const roundOptions = game === '3D Skill Runner'
        ? { topic: profile.path ? 'Career concepts' : 'Programming', path: profile.path }
        : options;
      const next = await startGameRound(owner, route, lease, roundOptions);
      answerIndex.current = 0;
      liveRound.current = next;
      setRegisteredRound(next);
      return next;
    } catch (error) {
      setRoundError(accountError(error));
      throw error;
    } finally {
      setOpeningRound(false);
    }
  };
  const grade = async (choice: number, attack?: number) => {
    if (!owner || !liveRound.current) throw new Error('Start a verified round first.');
    const result = await gradeGameAnswer(owner, liveRound.current.id, answerIndex.current, choice, attack);
    answerIndex.current += 1;
    return result;
  };

  const begin = (choice: Game) => {
    setGame(choice);
    liveRound.current = undefined;
    setRegisteredRound(undefined);
    setRoundError('');
    setPendingResult(undefined);
    setEarned(undefined);
    setRound((value) => value + 1);
    setScore(undefined);
    setCompletedAt(undefined);
    setAttempts([]);
    setSaved(false);
  };
  const record = async (result: { moves?: number[]; answers?: Attempt[] }) => {
    if (!owner || !liveRound.current || saving.current) return;
    saving.current = true;
    setPendingResult(result);
    setRoundError('');
    try {
      const verified = await finishGameRound(owner, liveRound.current.id, result.moves);
      setScore(verified.score);
      setEarned(verified.xp);
      setAttempts(result.answers ?? []);
      setSaved(true);
      setPendingResult(undefined);
      void query.invalidateQueries({ queryKey: accountKey });
      notifyRecordedActivity();
      if (genZ) buddyChime(true);
    } catch (error) {
      setRoundError(accountError(error));
    } finally {
      saving.current = false;
    }
  };
  const finish = (value: number, moves?: number[], answers?: Attempt[]) => {
    if (controlled) { void record({ moves, answers }); return; }
    setAttempts(answers ?? []);
    setScore(value);
    setCompletedAt(new Date().toISOString());
    setSaved(false);
    if (genZ) buddyChime(true);
  };
  const save = async () => {
    if (owner || !game || score === undefined || !completedAt || saved || workspace.pending) return;
    const prior = workspace.value[game];
    const playedDay = localDayKey(new Date(completedAt));
    const route = gameRoutes[gameNames.indexOf(game)]!;
    try {
      await workspace.save({
        ...workspace.value,
        [game]: {
          played: (prior?.played ?? 0) + 1,
          best: Math.max(score, prior?.best ?? 0),
          days: [...new Set([playedDay, ...(prior?.days ?? [])])].sort().slice(-60),
          lastRound: {
            at: completedAt,
            day: playedDay,
            score,
            correct: attempts.filter(({ question, choice }) => question.correct === choice).length,
            answered: attempts.length,
            concepts: [...new Set(attempts.map(({ question }) => question.concept))].slice(0, 20),
            missed: [
              ...new Set(
                attempts
                  .filter(({ question, choice }) => question.correct !== choice)
                  .map(({ question }) => question.concept),
              ),
            ].slice(0, 20),
            xp: prior?.played || useRewards.getState().events['game:' + route] ? 0 : 20,
          },
        },
      });
      award('game', route);
      notifyRecordedActivity();
      setSaved(true);
    } catch {
      // The request state displays its error and keeps the result available for retry.
    }
  };

  const finishKnowledge = (items: Attempt[]) => {
    const correct = items.filter((item) => item.choice === item.question.correct).length;
    finish(Math.round((correct * 100) / Math.max(1, items.length)), undefined, items);
  };
  const reveal = async (position: number) => {
    if (!owner || !liveRound.current) throw new Error('Start a verified round first.');
    const result = await revealGameCard(owner, liveRound.current.id, answerIndex.current, position);
    answerIndex.current += 1;
    return result.value;
  };
  const renderGame = (paused: boolean) => {
    if (!game) return null;
    if (game === '3D Skill Runner' || game === 'Battle the Doomscroll Dragon') {
      return (
        <Suspense fallback={<p role="status">Opening the arena…</p>}>
          <AdvancedGame title={game} paused={paused} finish={finishKnowledge} />
        </Suspense>
      );
    }
    if (game === 'Snakes & Ladders' || game === 'Knowledge Flyer' || game === 'Cloud Jump Trivia') {
      return (
        <Suspense fallback={<p role="status">Loading game…</p>}>
          <KnowledgeGame
            key={round}
            title={game}
            arcadePaused={genZ ? paused : undefined}
            finish={finishKnowledge}
          />
        </Suspense>
      );
    }
    if (game === 'Sudoku') return <Sudoku key={round} finish={finish} />;
    if (game === 'Reaction Time')
      return <ReactionGame key={round} finish={finish} paused={paused} />;
    if (game === 'Memory Match') return <MemoryGame key={round} finish={finish} />;
    if (game === 'Knowledge Flashcards') return <Flashcards key={round} finish={finish} />;
    return registeredRound
      ? <VerifiedQuestionGame key={round} round={registeredRound} finish={finishKnowledge} />
      : <QuestionGame key={round} game={game} finish={finish} />;
  };

  const renderRound = (paused: boolean, lease?: string) => {
    if (!controlled) return renderGame(paused);
    if (pendingResult) return (
      <div className="stack" role={roundError ? 'alert' : 'status'}>
        <p>{roundError || 'Verifying and saving your round?'}</p>
        {roundError && <>
          <button type="button" disabled={paused} onClick={() => void record(pendingResult)}>Retry saving</button>
          <button type="button" onClick={() => game && begin(game)}>Start a new round</button>
        </>}
      </div>
    );
    if (!registeredRound && !customStart) return (
      <div className="stack">
        {roundError && <p role="alert">{roundError}</p>}
        <button type="button" className="btn-primary self-start" disabled={paused || openingRound}
          onClick={() => void openRound(lease).catch(() => undefined)}>
          {openingRound ? 'Opening round?' : 'Start game'}
        </button>
      </div>
    );
    return (
      <GameRoundContext.Provider value={{ round: registeredRound, start: (options) => openRound(lease, options), grade, reveal }}>
        {roundError && <p role="alert">{roundError}</p>}
        {renderGame(paused)}
      </GameRoundContext.Provider>
    );
  };

  return (
    <div className="stack">
      <header className={genZ && !game ? 'workspace-title arena-home' : 'workspace-title'}>
        <h1>{genZ ? (game ?? 'Mindful Arcade — Play, Learn & Grow') : 'Mind Games'}</h1>
        <p>
          {genZ && !game
            ? 'Play a little. Learn a lot. Pick a short knowledge break.'
            : 'Practice recall, reasoning and problem-solving at your own pace.'}
        </p>
      </header>
      {invalid && <p role="status">Choose one of the available games.</p>}
      {genZ && initial && <Link to="/dashboard/games">Back to Mindful Arcade</Link>}
      {genZ && !initial && (
        <section className="panel stack">
          <h2>Daily challenge</h2>
          <p>
            {challenge} ·{' '}
            {workspace.value[challenge]?.days?.includes(dayKey) ? 'Done today' : 'Ready to play'}
          </p>
          <p>
            Level {1 + Math.floor(points / 100)} · {points} XP · {streak} day streak
          </p>
          <Link className="genz-card-link" to={gameLink(challenge)}>
            Play today’s challenge
          </Link>
        </section>
      )}
      {genZ && !initial && (
        <>
          <ArcadeStatus />
          <section className="arena-featured" aria-label="New arcade experiences">
            {advanced.map((name, index) => (
              <Link className="genz-card" to={gameLink(name)} key={name}>
                {index ? <Sparkles aria-hidden="true" /> : <Zap aria-hidden="true" />}
                <h2>{name}</h2>
                <p>{gameDescriptions[name]}</p>
              </Link>
            ))}
            <Link className="genz-card" to="/dashboard/cyber-pet">
              <Gamepad2 aria-hidden="true" />
              <h2>My Cyber-Pet</h2>
              <p>Grow a companion through real learning milestones.</p>
            </Link>
          </section>
        </>
      )}
      {!initial && (
        <section className="card-grid" aria-label="Featured knowledge games">
          {featured.map((name, index) => (
            <Link key={name} to={gameLink(name)} className="genz-card genz-career-card">
              <img
                alt=""
                loading="lazy"
                src={import.meta.env.BASE_URL + 'landing-pillar-' + (index + 1) + '.webp'}
                width={420}
                height={180}
              />
              <h2>{name}</h2>
              <p>{gameDescriptions[name]}</p>
            </Link>
          ))}
        </section>
      )}
      {(!genZ || !initial) && (
        <section className="workspace-game-options" aria-label="Choose a game">
          {(genZ
            ? gameNames.slice(0, -(featured.length + advanced.length))
            : gameNames.slice(0, 8)
          ).map((name) =>
            genZ ? (
              <Link key={name} className="panel workspace-game-choice" to={gameLink(name)}>
                <strong>{name}</strong>
                <span>{gameDescriptions[name]}</span>
                {suggested.includes(name) && <small>Suggested for you</small>}
                {workspace.value[name] && <small>Best score {workspace.value[name]?.best}%</small>}
              </Link>
            ) : (
              <button
                key={name}
                type="button"
                className="panel workspace-game-choice"
                aria-pressed={name === game}
                disabled={workspace.pending}
                onClick={() => begin(name)}
              >
                <strong>{name}</strong>
                <span>{gameDescriptions[name]}</span>
                {suggested.includes(name) && <small>Suggested for you</small>}
                {workspace.value[name] && <small>Best score {workspace.value[name]?.best}%</small>}
              </button>
            ),
          )}
        </section>
      )}
      {game && (
        <section className="panel stack" aria-label={game}>
          <h2>
            <Gamepad2 aria-hidden="true" /> {game}
          </h2>
          {score !== undefined ? (
            <div className="workspace-game-finish stack" role="status">
              <p>
                <Check aria-hidden="true" /> Round complete. Score {score}%.
                {earned !== undefined && (earned > 0 ? ' Verified. You earned ' + earned + ' XP.' : ' Verified and saved.')}
                {owner && practiceOnly && ' Practice only. This round does not earn XP or change your saved score.'}
                {!owner && saved && ' First completion of each game earns 20 XP.'}
              </p>
              {attempts.length > 0 && (
                <details>
                  <summary>Review {attempts.length} answers</summary>
                  <p>
                    {attempts.filter((answer) => answer.choice === answer.question.correct).length}{' '}
                    correct · {new Set(attempts.map((answer) => answer.question.concept)).size}{' '}
                    concepts practiced
                  </p>
                  <ol className="stack">
                    {attempts.map(({ question, choice }, index) => (
                      <li key={index}>
                        <strong>
                          {question.concept} · {choice === question.correct ? 'Correct' : 'Review'}
                        </strong>
                        <p>{question.explanation}</p>
                      </li>
                    ))}
                  </ol>
                  <Link to="/dashboard/roadmap">Find your next concept</Link>
                </details>
              )}
              <div className="workspace-actions">
                {!owner && <button
                  className="btn-primary"
                  type="button"
                  disabled={saved || workspace.pending}
                  onClick={() => void save()}
                >
                  {saved ? 'Score saved' : workspace.pending ? 'Saving…' : 'Save score'}
                </button>}
                <button
                  className="btn-secondary"
                  type="button"
                  disabled={workspace.pending}
                  onClick={() => begin(game)}
                >
                  Play again
                </button>
              </div>
              {workspace.error && !saved && (
                <p role="alert">Could not save your score. Try again.</p>
              )}
            </div>
          ) : genZ ? (
            <ArcadeGate key={round}>{renderRound}</ArcadeGate>
          ) : (
            renderRound(false)
          )}
        </section>
      )}
    </div>
  );
}

function VerifiedQuestionGame({ round, finish }: { round: Round; finish: (answers: Attempt[]) => void }) {
  const [answers, setAnswers] = useState<Attempt[]>([]);
  const deck = serverDeck(round);
  const question = deck[answers.length];
  if (!question) return null;
  return (
    <Quiz key={answers.length} question={question} onNext={(answer) => {
      const next = [...answers, answer];
      if (next.length === deck.length) finish(next);
      else setAnswers(next);
    }} />
  );
}

function QuestionGame({
  game,
  finish,
}: {
  game: keyof typeof questions;
  finish: (score: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number>();
  const [correct, setCorrect] = useState(0);
  const items = questions[game];
  const item = items[index]!;
  return (
    <div className="stack">
      <p className="workspace-muted">
        Question {index + 1} of {items.length}
      </p>
      <h3>{item.prompt}</h3>
      <div className="workspace-actions">
        {item.options.map((option, i) => (
          <button
            key={option}
            type="button"
            className={chosen === i ? 'btn-primary' : 'btn-secondary'}
            aria-pressed={chosen === i}
            disabled={chosen !== undefined}
            onClick={() => setChosen(i)}
          >
            {option}
          </button>
        ))}
      </div>
      {chosen !== undefined && (
        <div className="stack">
          <p role="status">
            {chosen === item.correct ? 'Correct. ' : 'Try this reasoning. '}
            {item.explain}
          </p>
          <button
            type="button"
            className="btn-primary self-start"
            onClick={() => {
              const total = correct + (chosen === item.correct ? 1 : 0);
              if (index + 1 === items.length) finish(Math.round((100 * total) / items.length));
              else {
                setCorrect(total);
                setIndex(index + 1);
                setChosen(undefined);
              }
            }}
          >
            {index + 1 === items.length ? 'See my score' : 'Next question'}
          </button>
        </div>
      )}
    </div>
  );
}

function Flashcards({ finish }: { finish: (score: number) => void }) {
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [known, setKnown] = useState(0);
  const [question, answer] = flashcards[index]!;
  const next = (remembered: boolean) => {
    const total = known + (remembered ? 1 : 0);
    if (index + 1 === flashcards.length) finish(Math.round((100 * total) / flashcards.length));
    else {
      setIndex(index + 1);
      setKnown(total);
      setReveal(false);
    }
  };
  return (
    <div className="stack">
      <p className="workspace-muted">
        Card {index + 1} of {flashcards.length}
      </p>
      <h3>{question}</h3>
      {reveal ? (
        <>
          <p role="status">{answer}</p>
          <div className="workspace-actions">
            <button type="button" className="btn-primary" onClick={() => next(true)}>
              I remembered
            </button>
            <button type="button" className="btn-secondary" onClick={() => next(false)}>
              Practice again later
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn-secondary self-start" onClick={() => setReveal(true)}>
          Reveal answer
        </button>
      )}
    </div>
  );
}

function shuffledDeck() {
  const cards = ['Leaf', 'Sun', 'Moon', 'Peach', 'Leaf', 'Sun', 'Moon', 'Peach'];
  for (let index = cards.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[other]] = [cards[other]!, cards[index]!];
  }
  return cards;
}
function MemoryGame({ finish }: { finish: (score: number) => void }) {
  const verification = useGameRound();
  const [deck] = useState(shuffledDeck);
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [error, setError] = useState('');
  const active = useRef(false);
  const [retry, setRetry] = useState<number>();
  const [checking, setChecking] = useState(false);
  const turn = async (index: number) => {
    if (active.current || opened.length === 2 || opened.includes(index) || matched.includes(index)
        || (retry !== undefined && retry !== index)) return;
    active.current = true;
    setChecking(true);
    setError('');
    try {
      const card = verification
        ? ['Leaf', 'Sun', 'Moon', 'Peach'][await verification.reveal(index)]!
        : deck[index]!;
      setRetry(undefined);
      setRevealed({ ...revealed, [index]: card });
      setOpened([...opened, index]);
      const first = opened[0];
      if (first === undefined) return;
      setMoves(moves + 1);
      if (revealed[first] === card) {
        const pairs = [...matched, first, index];
        setMatched(pairs);
        setOpened([]);
        if (pairs.length === deck.length) finish(Math.round((100 * (deck.length / 2)) / (moves + 1)));
      }
    } catch (reason) {
      setRetry(index);
      setError(accountError(reason));
    } finally {
      active.current = false;
      setChecking(false);
    }
  };
  return (
    <div className="stack">
      <p>Find four matching pairs. {matched.length / 2} found in {moves} turns.</p>
      <div className="workspace-memory">
        {deck.map((_, index) => {
          const shown = matched.includes(index) || opened.includes(index);
          const card = revealed[index];
          return (
            <button
              type="button"
              key={index}
              disabled={checking || matched.includes(index) || (retry !== undefined && retry !== index)}
              className={shown ? 'btn-primary' : 'btn-secondary'}
              aria-label={'Card ' + (index + 1) + (shown ? ', ' + card : ', hidden')}
              onClick={() => void turn(index)}
            >
              {shown ? card : '?'}
            </button>
          );
        })}
      </div>
      {error && <p role="alert">{error} Turn over the same card to retry.</p>}
      {opened.length === 2 && (
        <button type="button" className="btn-secondary self-start" onClick={() => setOpened([])}>
          Turn both cards back over
        </button>
      )}
    </div>
  );
}

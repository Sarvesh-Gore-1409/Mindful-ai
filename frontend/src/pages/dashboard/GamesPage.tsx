import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGenZ } from '@/features/genz/useGenZWorkspace';
import { useRewards } from '@/store/gamification-preview.store';
import { Check, Gamepad2 } from 'lucide-react';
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

const emptyResults: GameResults = {};

export function GamesPage() {
  const { game: slug } = useParams();
  const choice = gameNames[gameRoutes.findIndex((value) => value === slug)];
  return <GamesHub key={slug ?? 'hub'} initial={choice} invalid={!!slug && !choice} />;
}

function GamesHub({ initial, invalid }: { initial?: Game; invalid: boolean }) {
  const genZ = useGenZ();
  const award = useRewards((state) => state.award);
  const profile = useProfile((state) => state.profile);
  const workspace = useWorkspace('games', gamesSchema, emptyResults);
  const [game, setGame] = useState<Game | undefined>(initial);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState<number>();
  const [saved, setSaved] = useState(false);
  const suggested = recommendGames(profile.previewExperience, profile.interests);
  const begin = (choice: Game) => {
    setGame(choice);
    setRound((value) => value + 1);
    setScore(undefined);
    setSaved(false);
  };
  const finish = (value: number) => {
    setScore(value);
    setSaved(false);
  };
  const save = async () => {
    if (!game || score === undefined || saved) return;
    const prior = workspace.value[game];
    try {
      await workspace.save({
        ...workspace.value,
        [game]: { played: (prior?.played ?? 0) + 1, best: Math.max(score, prior?.best ?? 0) },
      });
      if (genZ) award('game', gameRoutes[gameNames.indexOf(game)]!);
      setSaved(true);
    } catch {
      // The request state displays its error and keeps the result available for retry.
    }
  };

  return (
    <div className="stack">
      <header className="workspace-title">
        <h1>{genZ && game ? game : 'Mind Games'}</h1>
        <p>Practice recall, reasoning and problem-solving at your own pace.</p>
      </header>
      {invalid && <p role="status">Choose one of the available games.</p>}
      {genZ && initial && <Link to="/dashboard/games">Back to Mind Games</Link>}
      {(!genZ || !initial) && (
        <section className="workspace-game-options" aria-label="Choose a game">
          {gameNames.map((name) =>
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
                {genZ && saved && ' First completion of each game earns 20 XP.'}
              </p>
              <div className="workspace-actions">
                <button
                  className="btn-primary"
                  type="button"
                  disabled={saved || workspace.pending}
                  onClick={() => void save()}
                >
                  {saved ? 'Score saved' : workspace.pending ? 'Saving…' : 'Save score'}
                </button>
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
          ) : game === 'Memory Match' ? (
            <MemoryGame key={round} finish={finish} />
          ) : game === 'Knowledge Flashcards' ? (
            <Flashcards key={round} finish={finish} />
          ) : (
            <QuestionGame key={round} game={game} finish={finish} />
          )}
        </section>
      )}
    </div>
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
  const [deck] = useState(shuffledDeck);
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const turn = (index: number) => {
    if (opened.length === 2 || opened.includes(index) || matched.includes(index)) return;
    setOpened([...opened, index]);
    const first = opened[0];
    if (first === undefined) return;
    setMoves(moves + 1);
    if (deck[first] === deck[index]) {
      const pairs = [...matched, first, index];
      setMatched(pairs);
      setOpened([]);
      if (pairs.length === deck.length) finish(Math.round((100 * (deck.length / 2)) / (moves + 1)));
    }
  };
  return (
    <div className="stack">
      <p>
        Find four matching pairs. {matched.length / 2} found in {moves} turns.
      </p>
      <div className="workspace-memory">
        {deck.map((card, index) => {
          const shown = matched.includes(index) || opened.includes(index);
          return (
            <button
              type="button"
              key={index}
              disabled={matched.includes(index)}
              className={shown ? 'btn-primary' : 'btn-secondary'}
              aria-label={'Card ' + (index + 1) + (shown ? ', ' + card : ', hidden')}
              onClick={() => turn(index)}
            >
              {shown ? card : '?'}
            </button>
          );
        })}
      </div>
      {opened.length === 2 && (
        <button type="button" className="btn-secondary self-start" onClick={() => setOpened([])}>
          Turn both cards back over
        </button>
      )}
    </div>
  );
}

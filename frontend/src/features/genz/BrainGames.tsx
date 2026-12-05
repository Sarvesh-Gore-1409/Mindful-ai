import { useEffect, useRef, useState } from 'react';

const board = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
const blank = [1, 2, 4, 7, 9, 10, 12, 15];

export function Sudoku({ finish }: { finish: (value: number) => void }) {
  const [variant] = useState(() => Math.floor(Math.random() * 4));
  const solution = board.map((number) => ((number + variant - 1) % 4) + 1);
  const [entries, setEntries] = useState(() =>
    solution.map((number, index) => (blank.includes(index) ? 0 : number)),
  );
  const [message, setMessage] = useState('');
  return (
    <div className="stack">
      <p>Fill each row, column, and 2×2 box with the numbers 1 through 4.</p>
      <div className="buddy-sudoku" aria-label="Four by four Sudoku">
        {entries.map((number, index) =>
          blank.includes(index) ? (
            <select
              key={index}
              aria-label={'Row ' + (Math.floor(index / 4) + 1) + ', column ' + ((index % 4) + 1)}
              value={number}
              onChange={(event) => {
                setEntries(
                  entries.map((item, pos) => (pos === index ? Number(event.target.value) : item)),
                );
                setMessage('');
              }}
            >
              {[0, 1, 2, 3, 4].map((item) => (
                <option key={item} value={item}>
                  {item || '·'}
                </option>
              ))}
            </select>
          ) : (
            <strong key={index} aria-label={'Fixed ' + number}>
              {number}
            </strong>
          ),
        )}
      </div>
      <button
        className="btn-primary self-start"
        type="button"
        disabled={entries.includes(0)}
        onClick={() => {
          if (entries.every((number, index) => number === solution[index])) finish(100);
          else
            setMessage('Some numbers conflict. Check each row, column, and box, then try again.');
        }}
      >
        Check my grid
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function ReactionGame({ finish }: { finish: (value: number) => void }) {
  const timer = useRef<number | undefined>(undefined);
  const started = useRef(0);
  const [state, setState] = useState<'ready' | 'waiting' | 'go'>('ready');
  const [result, setResult] = useState<number[]>([]);
  const [hint, setHint] = useState('');
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function play() {
    if (state === 'waiting') {
      window.clearTimeout(timer.current);
      setHint('Too early! Wait for “Tap now”.');
      setState('ready');
    } else if (state === 'go') {
      const next = [...result, Math.max(1, Math.round(performance.now() - started.current))];
      setResult(next);
      setState('ready');
    } else {
      setHint('');
      setState('waiting');
      timer.current = window.setTimeout(
        () => {
          started.current = performance.now();
          setState('go');
        },
        1100 + Math.random() * 2200,
      );
    }
  }
  const average = result.length
    ? Math.round(result.reduce((sum, value) => sum + value, 0) / result.length)
    : 0;
  return (
    <div className="stack">
      <p>
        Start the round and wait for the button to say “Tap now”. Use a mouse, touch, or the
        keyboard.
      </p>
      {result.length < 3 ? (
        <button
          className={state === 'go' ? 'btn-primary buddy-reaction' : 'btn-secondary buddy-reaction'}
          type="button"
          onClick={play}
        >
          {state === 'go'
            ? 'Tap now'
            : state === 'waiting'
              ? 'Wait…'
              : 'Start round ' + (result.length + 1)}
        </button>
      ) : (
        <button
          className="btn-primary self-start"
          type="button"
          onClick={() => finish(Math.min(100, Math.round(30000 / average)))}
        >
          Finish reaction game
        </button>
      )}
      <p role="status">
        {hint ||
          (result.length
            ? result.length + ' of 3 rounds · Average ' + average + ' ms'
            : 'Three rounds per game')}
      </p>
    </div>
  );
}

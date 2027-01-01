import { useEffect, useRef, useState } from 'react';
import { Bird, Cloud } from 'lucide-react';
import { Quiz, type Attempt } from './Quiz';
import type { Question } from './questions';

const initial = { y: 100, velocity: 0, x: 420 };
const limit = 230;
type Phase = 'choose' | 'ready' | 'flying' | 'question' | 'recover';

export function Flyer({
  deck,
  finish,
  paused,
}: {
  deck: Question[];
  finish: (items: Attempt[]) => void;
  paused: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('choose');
  const [untimed, setUntimed] = useState(false);
  const [checkpoint, setCheckpoint] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const physics = useRef({ ...initial });
  const [frame, setFrame] = useState({ ...initial });
  const gap = 115 + ((checkpoint % 3) - 1) * 14;

  useEffect(() => {
    if (phase !== 'flying' || paused) return;
    let request = 0;
    let previous = 0;
    function tick(now: number) {
      if (document.hidden) {
        previous = 0;
        request = requestAnimationFrame(tick);
        return;
      }
      const dt = previous ? Math.min(0.024, (now - previous) / 1000) : 0;
      previous = now;
      const model = physics.current;
      model.velocity += 420 * dt;
      model.y += model.velocity * dt;
      model.x -= (125 + checkpoint * 8) * dt;
      const crossing = model.x < 98 && model.x + 37 > 65;
      if (model.y < 10 || model.y > limit - 10 || (crossing && Math.abs(model.y - gap) > 54)) {
        setPhase('recover');
        return;
      }
      if (model.x < 15) {
        setPhase('question');
        return;
      }
      setFrame({ ...model });
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [phase, paused, checkpoint, gap]);

  function fly() {
    if (paused) return;
    if (phase === 'ready' || phase === 'recover') {
      physics.current = { ...initial };
      setFrame({ ...initial });
      setPhase('flying');
    }
    physics.current.velocity = -162;
  }

  return (
    <div className="stack">
      <p>
        Keep your bird inside the gap. Every gate pauses the flight for an educational question.
      </p>
      {phase === 'choose' && (
        <div className="workspace-actions">
          <button type="button" className="btn-primary" onClick={() => setPhase('ready')}>
            Flight mode
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setUntimed(true);
              setPhase('question');
            }}
          >
            Untimed quiz mode
          </button>
        </div>
      )}
      {!untimed && phase !== 'choose' && (
        <div className="knowledge-flight" aria-hidden="true">
          <Cloud className="knowledge-decor-cloud" />
          <Bird className="knowledge-bird" style={{ top: (100 * frame.y) / limit + '%' }} />
          <span
            className="knowledge-obstacle"
            style={{ left: (100 * frame.x) / 450 + '%', height: (100 * (gap - 60)) / limit + '%' }}
          />
          <span
            className="knowledge-obstacle knowledge-obstacle-bottom"
            style={{
              left: (100 * frame.x) / 450 + '%',
              height: (100 * (limit - gap - 60)) / limit + '%',
            }}
          />
        </div>
      )}
      {phase !== 'choose' && (
        <p>
          Checkpoint {checkpoint + 1} of {deck.length}
        </p>
      )}
      {!paused && (phase === 'ready' || phase === 'flying' || phase === 'recover') && (
        <div className="stack">
          {phase === 'recover' && (
            <p role="status">You bumped an obstacle. Retry or continue in untimed mode.</p>
          )}
          <div className="workspace-actions">
            <button className="btn-primary" type="button" onClick={fly}>
              {phase === 'ready' ? 'Launch flight' : phase === 'recover' ? 'Retry flight' : 'Flap'}
            </button>
            {phase === 'recover' && (
              <button
                className="btn-secondary"
                type="button"
                onClick={() => {
                  setUntimed(true);
                  setPhase('question');
                }}
              >
                Switch to untimed mode
              </button>
            )}
          </div>
        </div>
      )}
      {phase === 'question' && (
        <div hidden={paused}>
          <Quiz
            key={checkpoint}
            question={deck[checkpoint]!}
            onNext={(attempt) => {
              const next = [...attempts, attempt];
              setAttempts(next);
              if (next.length === deck.length) finish(next);
              else {
                setCheckpoint(checkpoint + 1);
                setPhase(untimed ? 'question' : 'ready');
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

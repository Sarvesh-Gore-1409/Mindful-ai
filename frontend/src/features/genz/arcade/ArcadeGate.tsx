import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Hourglass, Leaf, LockKeyhole } from 'lucide-react';
import { formatAllowance, useArcadeAccess } from './allowance';

export function ArcadeStatus({ compact = false }: { compact?: boolean }) {
  const allowance = useArcadeAccess();
  return (
    <section className={compact ? 'arena-allowance' : 'panel stack arena-allowance'}>
      {!compact && (
        <h2>
          <Hourglass size={18} aria-hidden="true" /> Today’s arcade allowance
        </h2>
      )}
      {allowance.data ? (
        <>
          <p>
            <strong>{formatAllowance(allowance.data.remainingMs)} of 15:00 remaining</strong> ·{' '}
            {formatAllowance(allowance.data.usedMs)} used
          </p>
          {!allowance.data.unlocked && (
            <p>
              <LockKeyhole size={15} aria-hidden="true" /> Complete and mark today’s approved Golden
              Study Block. Signed-in play also requires the planned minutes on your focus timer.
            </p>
          )}
          {allowance.data.unlocked && allowance.data.remainingMs === 0 && <RestLinks />}
          {allowance.demo && <small>Demo allowance is tracked in this browser.</small>}
        </>
      ) : allowance.isError ? (
        <p role="alert">
          The allowance service is unavailable.{' '}
          <button type="button" onClick={() => void allowance.refetch()}>
            Retry
          </button>
        </p>
      ) : (
        <p role="status">Checking today’s allowance…</p>
      )}
    </section>
  );
}

function RestLinks() {
  return (
    <div className="stack">
      <p>
        <Leaf size={16} aria-hidden="true" /> Your arcade time is complete for today. Mochi’s pet is
        taking a peaceful rest.
      </p>
      <div className="workspace-actions">
        <Link to="/dashboard/offline">Take a walk or try an offline activity</Link>
        <Link to="/dashboard/progress">View today’s progress</Link>
      </div>
    </div>
  );
}

export function ArcadeGate({ children }: { children: (paused: boolean, lease: string) => ReactNode }) {
  const allowance = useArcadeAccess();
  const [session] = useState(() => crypto.randomUUID());
  const release = useRef(allowance.control);
  useEffect(() => {
    release.current = allowance.control;
  }, [allowance.control]);
  const request = useRef<Promise<unknown>>(Promise.resolve());
  const active = useRef(false);
  const generation = useRef(0);
  const shown = useRef(false);
  const until = useRef({ lease: 0, cap: 0 });
  const [playing, setPlaying] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [available, setAvailable] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = allowance.data;
  const remaining = playing ? available : status?.remainingMs;

  const enqueue = (action: 'START' | 'PULSE' | 'STOP') => {
    const result = request.current
      .catch(() => undefined)
      .then(() => release.current(action, session));
    request.current = result;
    return result;
  };
  const stop = () => {
    if (!active.current) return;
    active.current = false;
    generation.current++;
    setPlaying(false);
    void enqueue('STOP').catch(() => undefined);
  };
  const accept = async (action: 'START' | 'PULSE') => {
    const sentAt = performance.now();
    const atGeneration = generation.current;
    const response = await enqueue(action);
    if (generation.current !== atGeneration) return;
    if (response.remainingMs === 0) setMounted(false);
    if (!shown.current || document.hidden || !response.active ||
        performance.now() >= sentAt + Math.min(response.leaseMs, response.remainingMs)) {
      stop();
      if (response.active && action === 'START') await enqueue('STOP');
      return;
    }
    until.current = { lease: sentAt + response.leaseMs, cap: sentAt + response.remainingMs };
    setAvailable(response.remainingMs);
    active.current = true;
    setPlaying(true);
    setMounted(true);
  };
  const start = async () => {
    setBusy(true);
    setError('');
    try {
      await accept('START');
    } catch {
      setError('Could not start timed play. Retry when the connection is available.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    shown.current = true;
    const visibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', stop);
    return () => {
      shown.current = false;
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', stop);
      stop();
    };
    // Each mounted game owns a single lease and queue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (!playing) return;
    const clock = window.setInterval(() => {
      const now = performance.now();
      setAvailable(Math.max(0, until.current.cap - now));
      if (now >= until.current.cap) setMounted(false);
      if (now >= Math.min(until.current.lease, until.current.cap) || document.hidden) stop();
    }, 200);
    const pulse = window.setInterval(() => {
      if (!active.current || document.hidden) return;
      void accept('PULSE').catch(() => {
        setError('Timed play paused until the allowance service reconnects.');
        stop();
      });
    }, 3_000);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(pulse);
    };
    // The current lease clock and API are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, session]);

  return (
    <div className="stack">
      <div className="arena-allowance stack">
        <h3>
          <Gamepad2 size={17} aria-hidden="true" /> Shared daily allowance
        </h3>
        {remaining !== undefined && (
          <p>
            <strong>{formatAllowance(remaining)} of 15:00 remaining</strong>
          </p>
        )}
        {allowance.demo && <small>Browser-only demo allowance.</small>}
        {playing && (
          <button type="button" className="btn-secondary self-start" onClick={stop}>
            Pause timed play
          </button>
        )}
        {!playing && status?.unlocked && remaining && remaining > 0 ? (
          <button
            type="button"
            className="btn-primary self-start"
            disabled={busy}
            onClick={() => void start()}
          >
            {busy ? 'Checking allowance…' : mounted ? 'Resume timed play' : 'Begin timed play'}
          </button>
        ) : null}
        {!status?.unlocked && status && (
          <p>
            Complete today’s approved Golden Study Block to unlock the arcade.
            {!allowance.demo && ' Record the planned minutes with the focus timer.'}{' '}
            <Link to="/dashboard/golden-study">Open Golden Study Block</Link>
          </p>
        )}
        {status?.occupied && !playing && (
          <p>Another game session may be open. Pause it before starting here.</p>
        )}
        {status?.unlocked && remaining === 0 && <RestLinks />}
        {allowance.isError && (
          <p role="alert">
            Timed play requires an available allowance.{' '}
            <button type="button" onClick={() => void allowance.refetch()}>
              Retry
            </button>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {mounted && remaining !== 0 && (
        <div inert={!playing} aria-label={!playing ? 'Game paused' : undefined}>
          {children(!playing, session)}
        </div>
      )}
    </div>
  );
}

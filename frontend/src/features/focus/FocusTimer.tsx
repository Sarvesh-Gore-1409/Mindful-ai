import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Timer } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useWellness } from '@/store/wellness-preview.store';
import { useFocus } from '@/store/focus-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { useIntervention } from '@/store/intervention-preview.store';
import { formatTime } from '@/lib/preview-time';

const contexts = [
  'Mathematics',
  'Programming',
  'Exam preparation',
  'Career learning',
  'Professional project',
  'Custom task',
];

export function FocusTimer() {
  const focus = useFocus();
  const timerError = useRewards((state) => state.timerError);
  const open = useIntervention((state) => state.open);
  const [duration, setDuration] = useState(
    [15, 25, 45].includes(focus.minutes) ? String(focus.minutes) : 'custom',
  );
  const [custom, setCustom] = useState(String(focus.minutes));
  const breakRunning = useWellness((state) => state.breakStatus === 'Running');
  const [context, setContext] = useState(
    contexts.includes(focus.context) ? focus.context : 'Custom task',
  );
  const [customTask, setCustomTask] = useState(
    contexts.includes(focus.context) ? '' : focus.context,
  );
  const active = focus.status === 'Running' || focus.status === 'Paused';
  const minutes = Number(duration === 'custom' ? custom : duration);
  const task = context === 'Custom task' ? customTask.trim() : context;
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 180 && Boolean(task);
  const remaining = focus.status === 'Ready' && valid ? minutes * 60000 : focus.remaining;
  const fraction = focus.status === 'Ready' ? 1 : remaining / (focus.minutes * 60000);

  return (
    <section className="panel glass focus-panel stack">
      <h2>
        <Timer aria-hidden="true" /> Focus timer
      </h2>
      <div className="focus-clock">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="clock-track" cx="60" cy="60" r="54" />
          <circle
            className="clock-fill"
            cx="60"
            cy="60"
            r="54"
            pathLength="100"
            strokeDasharray={fraction * 100 + ' 100'}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <div>
          <span role="timer" aria-label="Remaining focus time">
            {formatTime(remaining)}
          </span>
          <p role="status">{focus.status}</p>
        </div>
      </div>
      {!active && (
        <div className="form-grid">
          <label className="field">
            Session duration
            <select value={duration} onChange={(event) => setDuration(event.target.value)}>
              <option value="15">15 minutes</option>
              <option value="25">25 minutes</option>
              <option value="45">45 minutes</option>
              <option value="custom">Custom duration</option>
            </select>
          </label>
          {duration === 'custom' && (
            <label className="field">
              Custom minutes (1–180)
              <input
                type="number"
                min="1"
                max="180"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
              />
            </label>
          )}
          <label className="field">
            Session context
            <select value={context} onChange={(event) => setContext(event.target.value)}>
              {contexts.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          {context === 'Custom task' && (
            <label className="field">
              Custom task
              <input
                value={customTask}
                onChange={(event) => setCustomTask(event.target.value)}
                maxLength={100}
              />
            </label>
          )}
        </div>
      )}
      {active && (
        <p>
          Current task: <strong>{focus.context}</strong>
        </p>
      )}
      <div className="action-row">
        {!active && (
          <button
            className="btn-primary"
            data-start-focus
            disabled={!valid || breakRunning}
            onClick={(event) => {
              focus.configure(minutes, task);
              focus.start();
              open('focus', event.currentTarget, task);
            }}
          >
            Start focus session
          </button>
        )}
        {focus.status === 'Running' && (
          <button className="btn-secondary" onClick={focus.pause}>
            Pause
          </button>
        )}
        {focus.status === 'Paused' && (
          <button className="btn-primary" disabled={breakRunning} onClick={focus.resume}>
            Resume
          </button>
        )}
        {active && (
          <button className="btn-secondary" onClick={focus.end}>
            End session
          </button>
        )}
        <AlertDialog>
          {focus.status !== 'Ready' && (
            <AlertDialogTrigger asChild>
              <button className="btn-secondary">Reset session</button>
            </AlertDialogTrigger>
          )}
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              if (useFocus.getState().status === 'Ready') {
                event.preventDefault();
                document.querySelector<HTMLElement>('[data-start-focus]')?.focus();
              }
            }}
          >
            <AlertDialogTitle>Reset focus session?</AlertDialogTitle>
            <AlertDialogDescription>
              Reset the timer to its configured duration.
            </AlertDialogDescription>
            <div className="action-row">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={focus.reset}>Confirm reset</AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
        <Link className="btn-secondary" to="/dashboard/offline">
          Break options
        </Link>
      </div>
      {breakRunning && <p>End the offline break before starting or resuming a focus session.</p>}
      {timerError && <p role="alert">{timerError}</p>}
    </section>
  );
}

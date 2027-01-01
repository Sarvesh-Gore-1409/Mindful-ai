import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FocusTimer } from '@/features/focus/FocusTimer';
import { BreakStatus } from '@/features/offline-activities/OfflineMatcher';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { useWorkspace } from '@/features/auth/workspace';
import { AdaptiveDetoxPanel } from '@/features/detox/AdaptiveDetoxPanel';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import {
  emptyPlan,
  getScheduleStatus,
  inAwakeDay,
  localDayKey,
  planSchema,
} from '@/features/workspace/timetable';
import { useFocus } from '@/store/focus-preview.store';
import { useIntervention } from '@/store/intervention-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { useGenZWorkspace } from './useGenZWorkspace';

export function GenZFocus() {
  const { value: plan } = useWorkspace('timetable', planSchema, emptyPlan);
  const status = useFocus((state) => state.status);
  const rest = useWellness((state) => state.breakStatus === 'Running');
  const clock = getScheduleStatus(plan);
  const scheduled = [clock.current, clock.next].find((row) => row?.kind === 'learning');
  const [timerKey, setTimerKey] = useState(0);
  const active = status === 'Running' || status === 'Paused' || rest;
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Make space <em>to focus.</em>
        </h1>
      </header>
      {scheduled && (
        <section className="genz-card">
          <h2>Planned learning block</h2>
          <p>
            {scheduled.start}–{scheduled.end} · {scheduled.label}
          </p>
          <button
            type="button"
            className="btn-primary self-start"
            disabled={active}
            onClick={(event) => {
              const time = (value: string) =>
                inAwakeDay(value, plan.settings.wake, plan.settings.sleep);
              const minutes = Math.max(
                1,
                Math.min(180, time(scheduled.end) - time(scheduled.start)),
              );
              useFocus.getState().configure(minutes, scheduled.label);
              useFocus.getState().start();
              useIntervention.getState().open('focus', event.currentTarget, scheduled.label);
              setTimerKey((value) => value + 1);
            }}
          >
            Start planned focus
          </button>
        </section>
      )}
      <FocusTimer key={timerKey} />
      <BreakStatus />
      <div className="workspace-actions">
        <Link to="/dashboard/timetable">Review my timetable</Link>
        <Link to="/dashboard/progress">Review my focus progress</Link>
      </div>
    </div>
  );
}

const detoxStages = [
  [
    'Notice patterns',
    'Try one manual estimate each day and identify which browsing you would like to make more intentional.',
  ],
  [
    'Create a calmer routine',
    'Pick a planned browsing window and an offline option to try after a focus block.',
  ],
  ['Keep what works', 'Review your estimates and decide which target feels sustainable.'],
] as const;

export function GenZDetox() {
  const { account } = useWorkspaceSync();
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Set a gentler <em>digital pace.</em>
        </h1>
        <p>
          {account
            ? 'Review your browsing habits and approve a plan that fits your routine.'
            : 'Choose your own target for each week and decide when to apply it.'}
        </p>
      </header>
      {account ? <AdaptiveDetoxPanel account={account} /> : <GenZDetoxPreview />}
    </div>
  );
}

function GenZDetoxPreview() {
  const { journey, profile } = useGenZWorkspace();
  const store = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  });
  const [week, setWeek] = useState(0);
  const [edited, setEdited] = useState<number>();
  const [notice, setNotice] = useState('');
  const baseline = Math.min(240, journey.estimated ?? store.value.target);
  const plan = store.value.detox ?? {
    targets: [baseline, Math.round(baseline * 0.95), Math.round(baseline * 0.9)] as [
      number,
      number,
      number,
    ],
    completed: [],
    paused: true,
  };
  const active = plan.targets[week] ?? 0;
  const done = plan.completed.includes(week);
  const estimate = store.value.estimates[localDayKey(new Date())];
  const item = detoxStages[week]!;
  const save = async (next: typeof plan, message: string, target?: number) => {
    try {
      await store.save({ ...store.value, detox: next, target: target ?? store.value.target });
      setNotice(message);
    } catch {
      /* The request error is displayed below. */
    }
  };
  return (
    <section className="panel stack">
      <h2>Three-week digital detox plan</h2>
      <div className="workspace-actions">
        {detoxStages.map(([name], index) => (
          <button
            key={name}
            type="button"
            className="landing-chip"
            aria-pressed={week === index}
            onClick={() => {
              setWeek(index);
              setEdited(undefined);
            }}
          >
            Week {index + 1}
          </button>
        ))}
      </div>
      <h3>{item[0]}</h3>
      <p>{item[1]}</p>
      <p>
        {estimate === undefined
          ? 'Add today’s manual estimate to see progress.'
          : estimate + ' minutes entered today · ' + active + ' minute week target'}
      </p>
      {estimate !== undefined && (
        <progress
          className="genz-progress"
          aria-label="Manual minutes relative to selected target"
          value={Math.min(estimate, active)}
          max={active || 1}
        />
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const target = edited ?? active;
          const targets = [...plan.targets] as [number, number, number];
          targets[week] = target;
          void save({ ...plan, targets }, 'Saved and applied this week’s target.', target);
        }}
      >
        <label className="field">
          Recreational target for this week (min)
          <input
            type="number"
            required
            min={0}
            max={240}
            value={edited ?? active}
            onChange={(event) => setEdited(event.target.valueAsNumber)}
          />
        </label>
        <button className="btn-primary self-start" type="submit" disabled={store.pending}>
          Save and apply this target
        </button>
      </form>
      <div className="workspace-actions">
        <button
          className="btn-secondary"
          type="button"
          disabled={store.pending}
          onClick={() =>
            void save(
              { ...plan, paused: !plan.paused },
              plan.paused ? 'Plan active.' : 'Plan paused.',
            )
          }
        >
          {plan.paused ? 'Resume plan' : 'Pause plan'}
        </button>
        <button
          className="btn-secondary"
          type="button"
          disabled={store.pending}
          onClick={() =>
            void save(
              {
                ...plan,
                completed: done
                  ? plan.completed.filter((index) => index !== week)
                  : [...plan.completed, week],
              },
              done ? 'Week completion cleared.' : 'Week marked complete.',
            )
          }
        >
          {done ? 'Undo week completion' : 'Mark week complete'}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {store.error && <p role="alert">{accountError(store.error)}</p>}
      <div className="workspace-actions">
        <Link to="/dashboard/screen-time">Update my estimate</Link>
        <Link to="/dashboard/offline">Find an offline break</Link>
      </div>
    </section>
  );
}

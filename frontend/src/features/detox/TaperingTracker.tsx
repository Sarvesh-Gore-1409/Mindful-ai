import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { localDayKey } from '@/features/workspace/timetable';
import { useWellness } from '@/store/wellness-preview.store';
import { AdaptiveDetoxPanel } from './AdaptiveDetoxPanel';

const weeks = [
  {
    name: 'Awareness and Discovery',
    objectives: [
      'Understand browsing patterns',
      'Identify distracting websites',
      'Set a personal goal',
      'Try optional reminders',
    ],
    sample: 39,
  },
  {
    name: 'Gentle Nudges',
    objectives: [
      'Try a gradual browsing reduction',
      'Set aside focus time',
      'Explore contextual guidance',
      'Choose an offline alternative',
    ],
    sample: 24,
  },
  {
    name: 'Intentional Digital Habits',
    objectives: [
      'Strengthen focus habits',
      'Reduce unnecessary browsing',
      'Learn consistently',
      'Practice independent self-regulation',
    ],
    sample: 17,
  },
];

export function TaperingTracker({ compact = false }: { compact?: boolean }) {
  const { account } = useWorkspaceSync();
  return account ? (
    <AdaptiveDetoxPanel account={account} compact={compact} />
  ) : (
    <PreviewTracker compact={compact} />
  );
}

function PreviewTracker({ compact }: { compact: boolean }) {
  const {
    week,
    targets,
    selectWeek,
    setTarget,
    completedWeeks,
    planPaused,
    toggleWeek,
    togglePlan,
  } = useWellness();
  const sync = useWorkspaceSync();
  const targetTimer = useRef<number | undefined>(undefined);
  const stage = weeks[week] ?? weeks[0]!;
  const target = targets[week] ?? 30;
  const complete = completedWeeks.includes(week);
  const todayEstimate =
    sync.signedIn && sync.account
      ? (browsingSchema.safeParse(sync.account.workspace.browsing).data ?? baseBrowsing).estimates[
          localDayKey(new Date())
        ]
      : undefined;
  const shownUsed = todayEstimate ?? stage.sample;

  useEffect(() => {
    return () => {
      if (targetTimer.current !== undefined) window.clearTimeout(targetTimer.current);
    };
  }, []);

  const persistDetox = () => {
    if (!sync.signedIn) return;
    const latest = useWellness.getState();
    const tuple: [number, number, number] = [
      latest.targets[0] ?? 35,
      latest.targets[1] ?? 30,
      latest.targets[2] ?? 25,
    ];
    void sync.saveDetox({
      targets: tuple,
      completed: latest.completedWeeks,
      paused: latest.planPaused,
    });
  };

  const scheduleTargetSave = () => {
    if (!sync.signedIn) return;
    if (targetTimer.current !== undefined) window.clearTimeout(targetTimer.current);
    targetTimer.current = window.setTimeout(() => {
      targetTimer.current = undefined;
      persistDetox();
    }, 300);
  };

  return (
    <section className="panel stack">
      <h2>{compact ? 'Daily detox target' : 'Three-week tapering schedule'}</h2>
      <div className="week-row" aria-label="Tapering stages">
        {weeks.map((item, index) => (
          <button
            className="btn-secondary"
            aria-pressed={week === index}
            key={item.name}
            onClick={() => selectWeek(index)}
          >
            Week {index + 1}
          </button>
        ))}
      </div>
      <h3>
        Week {week + 1} — {stage.name}
      </h3>
      {!compact && (
        <ul className="topic-list">
          {stage.objectives.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <p>
        {todayEstimate !== undefined
          ? 'Today’s recorded browsing: '
          : sync.signedIn
            ? 'No manual estimate logged today · sample stage reference: '
            : 'Illustrative recreational browsing: '}
        <strong>
          {shownUsed} of {target} minutes
        </strong>{' '}
        per day.
      </p>
      <progress
        aria-label={
          todayEstimate !== undefined
            ? 'Today’s recorded recreational browsing used'
            : 'Illustrative recreational browsing used'
        }
        value={Math.min(shownUsed, target)}
        max={Math.max(1, target)}
      />
      <p>
        {todayEstimate !== undefined
          ? todayEstimate <= target
            ? 'Today is within target.'
            : 'Today is above target.'
          : stage.sample <= target
            ? 'Sample day within target.'
            : 'Sample day above target.'}{' '}
        {weeks[week + 1]
          ? 'Next: ' + weeks[week + 1]?.name + '.'
          : sync.signedIn
            ? 'Final tapering stage.'
            : 'Final preview stage.'}
      </p>
      <TargetInput
        key={week + ':' + (sync.account?.email ?? 'guest')}
        target={target}
        onChange={(value) => {
          setTarget(week, value);
          scheduleTargetSave();
        }}
        onCommit={persistDetox}
      />
      <p role="status">
        {planPaused ? 'Plan paused' : 'Plan active'} ·{' '}
        {complete ? 'Week marked complete' : 'Week in progress'}
        {sync.signedIn && sync.pending ? ' · Saving…' : ''}
      </p>
      {!compact && (
        <>
          <p>
            Weekly milestones are self-marked.{' '}
            {sync.signedIn
              ? 'Your targets and progress are saved to your account.'
              : 'This sample plan is for general wellness.'}
          </p>
          <div className="action-row">
            <button
              className="btn-secondary"
              disabled={sync.signedIn && sync.pending}
              onClick={() => {
                toggleWeek(week);
                persistDetox();
              }}
            >
              {complete ? 'Undo week completion' : 'Mark week complete'}
            </button>
            <button
              className="btn-secondary"
              disabled={sync.signedIn && sync.pending}
              onClick={() => {
                togglePlan();
                persistDetox();
              }}
            >
              {planPaused ? 'Resume plan' : 'Pause plan'}
            </button>
          </div>
        </>
      )}
      {sync.signedIn && Boolean(sync.error) && (
        <div className="inset action-row" role="alert">
          <span>{accountError(sync.error)}</span>
          <button
            type="button"
            className="btn-secondary"
            disabled={sync.pending}
            onClick={persistDetox}
          >
            Retry save
          </button>
        </div>
      )}
      {compact && <Link to="/dashboard/detox">Open tapering schedule →</Link>}
    </section>
  );
}

function TargetInput({
  target,
  onChange,
  onCommit,
}: {
  target: number;
  onChange: (value: number) => void;
  onCommit: () => void;
}) {
  const [value, setValue] = useState(String(target));

  return (
    <label className="field">
      Adjust daily target (minutes)
      <input
        type="number"
        min={0}
        max={240}
        value={value}
        onBlur={() => {
          setValue(String(target));
          onCommit();
        }}
        onChange={(event) => {
          setValue(event.target.value);
          const next = event.target.valueAsNumber;
          if (Number.isInteger(next) && next >= 0 && next <= 240) onChange(next);
        }}
      />
    </label>
  );
}

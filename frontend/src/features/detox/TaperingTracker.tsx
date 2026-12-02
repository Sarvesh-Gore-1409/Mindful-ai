import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWellness } from '@/store/wellness-preview.store';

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
  const stage = weeks[week] ?? weeks[0]!;
  const target = targets[week] ?? 30;
  const complete = completedWeeks.includes(week);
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
        Illustrative recreational browsing:{' '}
        <strong>
          {stage.sample} of {target} minutes
        </strong>{' '}
        per day.
      </p>
      <progress
        aria-label="Illustrative recreational browsing used"
        value={Math.min(stage.sample, target)}
        max={Math.max(1, target)}
      />
      <p>
        {stage.sample <= target ? 'Sample day within target.' : 'Sample day above target.'}{' '}
        {weeks[week + 1] ? 'Next: ' + weeks[week + 1]?.name + '.' : 'Final preview stage.'}
      </p>
      <TargetInput key={week} target={target} onChange={(value) => setTarget(week, value)} />
      <p role="status">
        {planPaused ? 'Plan paused' : 'Plan active'} ·{' '}
        {complete ? 'Week marked complete' : 'Week in progress'}
      </p>
      {!compact && (
        <>
          <p>Weekly milestones are self-marked. This sample plan is for general wellness.</p>
          <div className="action-row">
            <button className="btn-secondary" onClick={() => toggleWeek(week)}>
              {complete ? 'Undo week completion' : 'Mark week complete'}
            </button>
            <button className="btn-secondary" onClick={togglePlan}>
              {planPaused ? 'Resume plan' : 'Pause plan'}
            </button>
          </div>
        </>
      )}
      {compact && <Link to="/dashboard/detox">Open tapering schedule →</Link>}
    </section>
  );
}

function TargetInput({ target, onChange }: { target: number; onChange: (value: number) => void }) {
  const [value, setValue] = useState(String(target));
  return (
    <label className="field">
      Adjust daily target (minutes)
      <input
        type="number"
        min={0}
        max={240}
        value={value}
        onBlur={() => setValue(String(target))}
        onChange={(event) => {
          setValue(event.target.value);
          const next = event.target.valueAsNumber;
          if (Number.isInteger(next) && next >= 0 && next <= 240) onChange(next);
        }}
      />
    </label>
  );
}

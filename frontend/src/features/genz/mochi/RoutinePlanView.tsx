import { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Coffee,
  Gamepad2,
  Moon,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import { MetricChart } from '@/components/charts/MetricChart';
import {
  activityMinutes,
  categoryName,
  categoryOf,
  dayDistribution,
} from '@/features/workspace/goalScheduler';
import {
  getScheduleStatus,
  localDayKey,
  scheduleClock,
  weekdays,
  type Activity,
  type Plan,
} from '@/features/workspace/timetable';

const icons = {
  academic: BookOpen,
  coaching: BookOpen,
  travel: CalendarDays,
  study: BookOpen,
  golden: Sparkles,
  recreation: Smartphone,
  game: Gamepad2,
  personal: Sun,
  meal: Coffee,
  rest: Moon,
};

export function RoutinePlanView({
  plan,
  editing,
}: {
  plan: Plan;
  editing?: (day: number, row: number, patch: Partial<Activity>) => boolean;
}) {
  const [mode, setMode] = useState<'table' | 'timeline' | 'week'>('table');
  const now = new Date();
  const clock = scheduleClock(plan.settings, now);
  const [day, setDay] = useState(clock.day);
  const [rowEdit, setRowEdit] = useState<number>();
  const dayRows = plan.week[day] ?? [];
  const active = getScheduleStatus(plan, now);
  const marks = plan.activityLog;
  const date = new Date(now);
  date.setDate(date.getDate() + day - ((now.getDay() + 6) % 7));
  const status = (row: Activity) =>
    marks?.[[localDayKey(date), row.start, row.end, row.kind].join('|')] ??
    (day === active.day && row === active.current
      ? 'In progress'
      : day === active.day && row === active.next
        ? 'Up next'
        : '');
  const { scheduled, free, entries } = dayDistribution(plan, day);
  const summary = Object.fromEntries(entries) as Record<(typeof entries)[number][0], number>;
  const displayed = rowEdit === undefined ? undefined : dayRows[rowEdit];

  return (
    <div className="routine-output stack">
      <div className="mochi-card-actions" aria-label="Timetable view">
        {(
          [
            ['table', 'Tabular view'],
            ['timeline', 'Daily timeline'],
            ['week', 'Weekly calendar'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              setRowEdit(undefined);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {mode !== 'week' && (
        <label className="field">
          Day to review
          <select
            value={day}
            onChange={(e) => {
              setDay(Number(e.target.value));
              setRowEdit(undefined);
            }}
          >
            {weekdays.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode === 'table' && (
        <div className="routine-table" tabIndex={0} role="region" aria-label="Daily timetable">
          <table>
            <caption className="sr-only">{weekdays[day]} timetable</caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Activity</th>
                <th scope="col">Focus and energy</th>
                {editing && <th scope="col">Edit</th>}
              </tr>
            </thead>
            <tbody>
              {dayRows.map((row, index) => (
                <tr data-category={categoryOf(row)} key={row.start + row.label}>
                  <td>
                    {row.start}–{row.end}
                  </td>
                  <th scope="row">{row.label}</th>
                  <td>
                    {categoryName(categoryOf(row))}
                    {status(row) && ' · ' + status(row)}
                  </td>
                  {editing && (
                    <td>
                      {row.kind !== 'commitment' &&
                        row.category !== 'travel' &&
                        row.category !== 'meal' && (
                          <button
                            type="button"
                            aria-label={'Edit ' + row.label}
                            onClick={() => setRowEdit(index)}
                          >
                            Edit
                          </button>
                        )}
                    </td>
                  )}
                </tr>
              ))}
              <tr data-category="sleep">
                <td>
                  {plan.settings.sleep}–{plan.settings.wake}
                </td>
                <th scope="row">Sleep</th>
                <td>Protected rest</td>
                {editing && <td />}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {mode === 'timeline' && (
        <>
          {clock.day === day && (
            <p>
              <strong>Local time</strong>{' '}
              {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            </p>
          )}
          <ol className="routine-timeline">
            {dayRows.map((row) => {
              const category = categoryOf(row);
              const Icon = icons[category];
              return (
                <li key={row.start + row.label} data-category={category}>
                  <Icon size={16} aria-hidden="true" />
                  <time>{row.start}</time> <strong>{row.label}</strong>
                  <small>
                    {activityMinutes(plan, row)} min{status(row) && ' · ' + status(row)}
                  </small>
                </li>
              );
            })}
          </ol>
          <p>
            <Moon size={15} aria-hidden="true" /> Sleep starts at {plan.settings.sleep}.
          </p>
        </>
      )}
      {mode === 'week' && (
        <div className="routine-week">
          {weekdays.map((name, index) => (
            <section key={name}>
              <h4>{name}</h4>
              <ul>
                {(plan.week[index] ?? []).map((row) => (
                  <li data-category={categoryOf(row)} key={row.start + row.label}>
                    <time>{row.start}</time> {row.label}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {editing && displayed && rowEdit !== undefined && (
        <form
          key={day + '-' + rowEdit}
          className="routine-window stack"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            if (
              editing(day, rowEdit, {
                start: String(data.get('start')),
                end: String(data.get('end')),
                label: String(data.get('label')),
              })
            )
              setRowEdit(undefined);
          }}
        >
          <h4>Edit {displayed.label}</h4>
          <label className="field">
            Activity name
            <input name="label" required maxLength={90} defaultValue={displayed.label} />
          </label>
          <div className="mochi-card-actions">
            <label className="field">
              Start time
              <input name="start" type="time" required defaultValue={displayed.start} />
            </label>
            <label className="field">
              End time
              <input name="end" type="time" required defaultValue={displayed.end} />
            </label>
          </div>
          <div className="mochi-card-actions">
            <button type="submit">Apply draft edit</button>
            <button type="button" onClick={() => setRowEdit(undefined)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {mode !== 'week' && (
        <details className="routine-distribution">
          <summary>
            Daily balance · {scheduled} min scheduled · {free} min free while awake
          </summary>
          <MetricChart
            title={weekdays[day] + ' time distribution'}
            description="Minutes from this timetable, including sleep and free time."
            kind="donut"
            sample={false}
            data={[{ date: weekdays[day] ?? 'Selected day', ...summary }]}
            series={entries.map(([name], index) => ({
              key: name,
              label:
                name === 'sleep' ? 'Sleep' : name === 'free' ? 'Free time' : categoryName(name),
              color: [
                'var(--mochi-accent)',
                'var(--mochi-learning)',
                'var(--mochi-outline)',
                'var(--mochi-success)',
                'var(--mochi-user)',
              ][index % 5],
            }))}
          />
        </details>
      )}
    </div>
  );
}

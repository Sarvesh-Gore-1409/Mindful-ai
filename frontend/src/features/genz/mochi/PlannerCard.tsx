import { useState } from 'react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import {
  emptyPlan,
  getScheduleStatus,
  inAwakeDay,
  orderActivities,
  planSchema,
  validateWeek,
  weekdays,
  type Plan,
} from '@/features/workspace/timetable';

const clock = (minutes: number) => {
  const time = minutes % 1440;
  return [Math.floor(time / 60), time % 60].map((part) => String(part).padStart(2, '0')).join(':');
};
function suggestedWindow(plan: Plan, day: number, duration: number) {
  const { wake, sleep } = plan.settings;
  const rows = plan.week[day] ?? [];
  const existing = rows.find((row) => row.kind === 'recreation');
  if (existing) return existing.start;
  const point = (value: string) => inAwakeDay(value, wake, sleep);
  const fixed = orderActivities(rows, wake, sleep);
  const lastLearning = fixed.findLast(
    (row) => row.kind === 'learning' || row.kind === 'commitment',
  );
  const findGap = (initial: number) => {
    let pointer = initial;
    for (const row of fixed) {
      if (point(row.start) >= pointer + duration) return pointer;
      pointer = Math.max(pointer, point(row.end));
    }
    return pointer + duration <= point(sleep) ? pointer : undefined;
  };
  const start =
    findGap(lastLearning ? point(lastLearning.end) : point(wake)) ?? findGap(point(wake));
  return start === undefined ? '' : clock(start);
}

export function ScrollingCard({ send }: { send: (text: string) => void }) {
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const existing = getScheduleStatus(timetable.value);
  const [day, setDay] = useState(existing.day);
  const [length, setLength] = useState(timetable.value.settings.recreation || 30);
  const [start, setStart] = useState(() => suggestedWindow(timetable.value, existing.day, length));
  const suggested = suggestedWindow(timetable.value, day, length);
  const [notice, setNotice] = useState('');
  const { wake, sleep } = timetable.value.settings;
  return (
    <section className="mochi-card">
      <h3>Plan a scrolling break</h3>
      {timetable.present ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            const end = clock(inAwakeDay(start, wake, sleep) + length);
            const week = timetable.value.week.map((rows, index) =>
              index === day
                ? orderActivities(
                    [
                      ...rows.filter(({ kind }) => kind !== 'recreation'),
                      {
                        start,
                        end,
                        kind: 'recreation' as const,
                        label: 'Intentional recreational browsing',
                      },
                    ],
                    wake,
                    sleep,
                  )
                : rows,
            );
            const invalid = validateWeek(week, wake, sleep);
            if (invalid) {
              setNotice(invalid + ' Choose another time or use a shorter break.');
              return;
            }
            void timetable
              .save({ ...timetable.value, week })
              .then(() => setNotice('Browsing window saved for ' + weekdays[day] + '.'))
              .catch((error: unknown) => setNotice(accountError(error)));
          }}
        >
          <p>
            {suggested
              ? 'Suggested starting time is ' + suggested + '.'
              : 'Choose a shorter break or another day to fit your timetable.'}{' '}
            This updates the selected weekday.
          </p>
          <div className="mochi-card-actions">
            <label>
              Day{' '}
              <select
                value={day}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setDay(next);
                  setStart(suggestedWindow(timetable.value, next, length));
                }}
              >
                {weekdays.map((value, index) => (
                  <option key={value} value={index}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Choose another time{' '}
              <input
                type="time"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Duration (min){' '}
              <input
                type="number"
                required
                min={1}
                max={240}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="mochi-card-actions">
            <button type="submit" disabled={timetable.pending}>
              Accept suggestion
            </button>
            <button type="button" onClick={() => setNotice('Your current timetable is kept.')}>
              Continue current routine
            </button>
            <Link to="/dashboard/offline">Take an offline break</Link>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => send('Create my timetable')}>
          Create a timetable first
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Clock3, Leaf } from 'lucide-react';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { initialRoutine, routineSchema } from '@/features/workspace/goalRoutine';
import { activityMinutes } from '@/features/workspace/goalScheduler';
import {
  emptyPlan,
  getScheduleStatus,
  inAwakeDay,
  localDayKey,
  planSchema,
  scheduleClock,
  type Activity,
} from '@/features/workspace/timetable';
import { useRewards } from '@/store/gamification-preview.store';
import { useFocus } from '@/store/focus-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { useGenZWorkspace } from '../useGenZWorkspace';
import './routine.css';

const reviews = [
  [
    'I followed most of my timetable',
    'Keep the blocks that felt realistic and adjust one that was harder to follow.',
  ],
  [
    'I completed my learning goals',
    'Write down the next concept you want to understand before you plan tomorrow.',
  ],
  ['I needed more rest', 'Try a shorter study block or protect a longer rest period tomorrow.'],
  [
    'My schedule changed',
    'Update the fixed times first, then arrange the flexible blocks around them.',
  ],
  [
    'I want to improve tomorrow’s routine',
    'Pick one change to trial tomorrow and review how it feels.',
  ],
] as const;
export function DailyReflection() {
  const routine = useWorkspace('routine', routineSchema, initialRoutine);
  const day = localDayKey(new Date());
  const [error, setError] = useState('');
  const choice = routine.value.review?.day === day ? routine.value.review.choice : undefined;
  const feedback = reviews.find(([label]) => label === choice)?.[1];
  return (
    <section className="routine-window routine-reflection">
      <h4>How did your routine work for you today?</h4>
      <div className="mochi-card-actions">
        {reviews.map(([label]) => (
          <button
            type="button"
            key={label}
            aria-pressed={choice === label}
            disabled={routine.pending}
            onClick={() =>
              void routine
                .save({ ...routine.value, review: { day, choice: label } })
                .then(() => setError(''))
                .catch((problem: unknown) => setError(accountError(problem)))
            }
          >
            {label}
          </button>
        ))}
      </div>
      {feedback && (
        <p role="status">
          {feedback} <Link to="/dashboard/assistant?topic=timetable">Plan tomorrow with Mochi</Link>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function TodayPlanning() {
  const store = useWorkspace('timetable', planSchema, emptyPlan);
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const focus = useFocus((state) => state.status);
  const breakRunning = useWellness((state) => state.breakStatus === 'Running');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const status = getScheduleStatus(store.value, now);
  const { wake, sleep } = store.value.settings;
  const clock = scheduleClock(store.value.settings, now);
  const effective = new Date(now);
  if ((now.getDay() + 6) % 7 !== clock.day) effective.setDate(effective.getDate() - 1);
  const day = localDayKey(effective);
  const key = (row: Activity) => [day, row.start, row.end, row.kind].join('|');
  const activity = status.current ?? status.next;
  const marked = activity && store.value.activityLog?.[key(activity)];
  const golden = status.rows.find((row) => row.category === 'golden');
  const save = async (row: Activity, state: 'completed' | 'skipped') => {
    const combined = { ...store.value.activityLog, [key(row)]: state };
    const activityLog = Object.fromEntries(
      Object.entries(combined)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 300),
    );
    try {
      await store.save({ ...store.value, activityLog });
      setError('');
      setNotice('Activity marked ' + state + '.');
    } catch (problem) {
      setError(accountError(problem));
    }
  };
  return (
    <article className="genz-card mochi-surface genz-today routine-dashboard">
      <h2>
        <CalendarDays size={19} aria-hidden="true" /> Today’s timetable
      </h2>
      {activity ? (
        <>
          <p>
            <strong>{status.current ? 'In progress' : 'Up next'}</strong> · {activity.label} ·{' '}
            {activity.start}–{activity.end}
            {status.current &&
              ' · ' +
                Math.max(0, inAwakeDay(activity.end, wake, sleep) - clock.minute) +
                ' min remaining'}
          </p>
          {marked && <p>Recorded as {marked}.</p>}
          {status.current && status.next && (
            <p>
              <strong>Up next</strong> · {status.next.start} {status.next.label}
            </p>
          )}
          {golden && (
            <p>
              <strong>Career learning</strong> · {golden.start}{' '}
              {store.value.settings.goal || golden.label}
            </p>
          )}
          <div className="mochi-card-actions">
            <button
              type="button"
              className="btn-secondary"
              disabled={
                activity.kind === 'learning' &&
                (focus === 'Running' || focus === 'Paused' || breakRunning)
              }
              onClick={() => {
                if (activity.category === 'game') {
                  navigate('/dashboard/games/cloud-jump?topic=career');
                  return;
                }
                if (activity.kind === 'learning') {
                  useFocus
                    .getState()
                    .configure(
                      Math.min(180, activityMinutes(store.value, activity)),
                      activity.label,
                    );
                  useFocus.getState().start();
                  navigate('/dashboard/focus');
                  return;
                }
                setNotice(
                  'Ready to start ' +
                    activity.label.toLowerCase() +
                    '. Mark it complete when you finish.',
                );
              }}
            >
              Start activity
            </button>
            <button
              className="btn-secondary"
              type="button"
              disabled={store.pending || marked === 'completed'}
              onClick={() => void save(activity, 'completed')}
            >
              Mark complete
            </button>
            <button
              className="btn-secondary"
              type="button"
              disabled={store.pending || marked === 'skipped'}
              onClick={() => void save(activity, 'skipped')}
            >
              Skip
            </button>
            <Link to={'/dashboard/timetable?day=' + clock.day}>Reschedule</Link>
            <Link to="/dashboard/assistant?topic=timetable">Ask Mochi</Link>
          </div>
        </>
      ) : (
        <p>
          {status.rows.length
            ? 'No more blocks are scheduled today.'
            : 'Ask Mochi to plan your first timetable.'}
        </p>
      )}
      {status.rows.length > 0 && (
        <details>
          <summary>See today’s activities</summary>
          <ul className="genz-mini-schedule">
            {status.rows.map((row) => (
              <li key={row.start}>
                <time>{row.start}</time>
                {row.label}
                {store.value.activityLog?.[key(row)] && ' · ' + store.value.activityLog[key(row)]}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Link to="/dashboard/timetable">Open my timetable</Link>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export function DigitalBalanceToday() {
  const { profile } = useGenZWorkspace();
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const usage = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  }).value;
  const focus = useRewards((state) => state.focusSessions);
  const day = localDayKey(new Date());
  const recorded = usage.estimates[day];
  const goal = timetable.present ? timetable.value.settings.recreation : usage.target;
  const status = getScheduleStatus(timetable.value);
  const planned = status.rows
    .filter((row) => row.kind === 'learning')
    .reduce((total, row) => total + activityMinutes(timetable.value, row), 0);
  const focused = Object.values(focus)
    .filter((session) => session.day === day)
    .reduce((sum, session) => sum + session.minutes, 0);
  return (
    <article className="genz-card genz-wellness routine-dashboard">
      <h2>
        <Leaf size={19} aria-hidden="true" /> Your digital balance today
      </h2>
      <p>
        <strong>{goal} min target</strong> ·{' '}
        {recorded === undefined
          ? 'No usage logged yet'
          : recorded + ' min manually logged · ' + Math.max(0, goal - recorded) + ' min remaining'}
      </p>
      <p>
        {status.browsing
          ? 'Next planned scrolling period starts at ' + status.browsing.start
          : 'No more scrolling periods planned today.'}
      </p>
      <p>
        <Clock3 size={15} aria-hidden="true" /> {planned} min planned learning · {focused} min
        completed focus
      </p>
      {recorded !== undefined && recorded > goal && (
        <p>
          You’ve used more than today’s target. You can keep your current plan, switch to an offline
          break, or adjust tomorrow’s routine.
        </p>
      )}
      <div className="workspace-actions">
        <Link to="/dashboard/screen-time">Review screen-time entries</Link>
        <Link to="/dashboard/offline">Take an offline break</Link>
        <Link to="/dashboard/assistant?topic=timetable">Adjust browsing time with Mochi</Link>
      </div>
    </article>
  );
}

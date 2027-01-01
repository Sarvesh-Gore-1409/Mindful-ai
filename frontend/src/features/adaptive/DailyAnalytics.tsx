import { useState } from 'react';
import { BookOpen, Gauge, Smartphone, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MetricChart } from '@/components/charts/MetricChart';
import { minuteLabel, useAnalytics } from '@/features/analytics/analytics-api';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { emptyPlan, planSchema } from '@/features/workspace/timetable';
import { useProfile } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import {
  focusScore,
  learningByDay,
  usageDaySchema,
  usageSchema,
  weekEnding,
  type Usage,
} from './metrics';

const initial: Usage = { days: {} };
const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export function DailyAnalytics({ name }: { name: string }) {
  const { signedIn } = useWorkspaceSync();
  const daily = useAnalytics('daily');
  const weekly = useAnalytics('weekly');
  const usage = useWorkspace('dailyUsage', usageSchema, initial);
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const profile = useProfile((state) => state.profile);
  const { events, focusSessions, milestoneDays } = useRewards();
  const week = weekEnding(new Date());
  const today = week[6]!.key;
  const yesterday = week[5]!.key;
  const [selected, setSelected] = useState(today);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const entry = usage.value.days[selected];
  const completed = learningByDay(timetable.value);
  const learning = (day: string) =>
    day in completed || day in usage.value.days
      ? (completed[day] ?? 0) + (usage.value.days[day]?.learning ?? 0)
      : null;
  const todayUsage = usage.value.days[today];
  const yesterdaySocial = usage.value.days[yesterday]?.social;
  const todaySocial = todayUsage?.social;
  const reduction =
    todaySocial !== undefined && yesterdaySocial !== undefined && yesterdaySocial > 0
      ? Math.round(((yesterdaySocial - todaySocial) * 100) / yesterdaySocial)
      : 0;
  const milestones = Object.entries(milestoneDays).filter(
    ([id, date]) => date === today && events[id] === 'milestone',
  ).length;
  const focused = Object.values(focusSessions)
    .filter((session) => session.day === today)
    .reduce((sum, record) => sum + record.minutes, 0);
  const score = focusScore(
    focused,
    learning(today) ?? 0,
    profile.focus,
    timetable.value.settings.learning || profile.duration,
  );
  const chart = week.map(({ key, day }) => ({
    date: dateLabel.format(day),
    social: usage.value.days[key]?.social ?? null,
    learning: learning(key),
  }));
  const measured = weekly.data?.days.map(({ date, recreationalMinutes, learningMinutes }) => ({
    date: date.slice(5),
    social: recreationalMinutes,
    learning: learningMinutes,
  })) ?? [];
  const signedInChart = measured.some(({ social, learning }) => social !== null || learning > 0)
    ? measured
    : [];

  return (
    <section className="stack" aria-labelledby="adaptive-analytics-title">
      <div className="adaptive-section-head">
        <h2 id="adaptive-analytics-title">Screen time &amp; learning</h2>
      </div>
      <div className="adaptive-metrics">
        <article className="adaptive-panel">
          <Smartphone aria-hidden="true" />
          <h3>Manually entered phone usage today</h3>
          <strong>{signedIn ? minuteLabel(daily.data?.totals.manualPhoneMinutes ?? null)
            : todayUsage ? todayUsage.phone + ' min' : 'No entry'}</strong>
        </article>
        <article className="adaptive-panel">
          <BookOpen aria-hidden="true" />
          <h3>{signedIn ? 'Completed timetable learning today' : 'Skill learning today'}</h3>
          <strong>{signedIn ? minuteLabel(daily.data?.totals.learningMinutes ?? null)
            : learning(today) === null ? 'No entry' : learning(today) + ' min'}</strong>
        </article>
        <article className="adaptive-panel">
          <Gauge aria-hidden="true" />
          <h3>Focus score</h3>
          <strong>{signedIn ? (daily.data?.focusScore.value == null ? 'No score' : daily.data.focusScore.value + ' / 100')
            : (score === undefined ? 'No activity' : score + ' / 100')}</strong>
          {signedIn ? <Link to="/dashboard/analytics">See how the score is calculated</Link>
            : <p>60% of the score comes from focus goals and 40% from learning goals.</p>}
        </article>
      </div>
      {signedIn && (daily.isPending || weekly.isPending) && <p role="status">Loading recorded activity…</p>}
      {signedIn && (daily.isError || weekly.isError) && <p role="alert">Account activity is unavailable right now.</p>}
      <div className="adaptive-grid">
        <MetricChart
          kind="bar"
          sample={false}
          title="Your last 7 days"
          description={signedIn
            ? 'Measured recreational browsing and completed timetable learning.'
            : 'Daily minutes spent on social apps and skill learning. Blank days have no record.'}
          data={signedIn ? signedInChart : chart.some((day) => day.social !== null || day.learning !== null) ? chart : []}
          series={[
            { key: 'social', label: signedIn ? 'Measured recreation (min)' : 'Social media (min)' },
            { key: 'learning', label: 'Skill learning (min)', color: 'var(--secondary-ink)' },
          ]}
        />
        <section className="adaptive-panel stack">
          <h3>Log screen time</h3>
          <p>
            Enter totals from your phone’s screen-time report. These entries are kept separately from
            measured browsing and completed timetable time.
          </p>
          <div className="field">
            <label htmlFor="usage-day">Day</label>
            <select
              id="usage-day"
              value={selected}
              onChange={(event) => {
                setSelected(event.target.value);
                setError('');
                setStatus('');
              }}
            >
              {week.map(({ day, key }) => (
                <option key={key} value={key}>
                  {dateLabel.format(day)}
                </option>
              ))}
            </select>
          </div>
          <form
            key={selected}
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              setStatus('');
              const data = new FormData(event.currentTarget);
              const parsed = usageDaySchema.safeParse({
                phone: Number(data.get('phone')),
                social: Number(data.get('social')),
                learning: Number(data.get('learning')),
              });
              if (!parsed.success) {
                setError(parsed.error.issues[0]?.message ?? 'Check the minutes and try again.');
                return;
              }
              const days = Object.fromEntries(
                Object.entries({ ...usage.value.days, [selected]: parsed.data })
                  .sort(([a], [b]) => a.localeCompare(b))
                  .slice(-90),
              );
              void usage
                .save({ days })
                .then(() => {
                  setError('');
                  setStatus('Saved for ' + selected + '.');
                })
                .catch((error: unknown) => setError(accountError(error)));
            }}
          >
            <label className="field">
              Total phone minutes{' '}
              <input
                type="number"
                name="phone"
                min={0}
                max={1440}
                required
                defaultValue={entry?.phone}
              />
            </label>
            <label className="field">
              Social media minutes{' '}
              <input
                type="number"
                name="social"
                min={0}
                max={1440}
                required
                defaultValue={entry?.social}
              />
            </label>
            <label className="field">
              Learning outside your timetable (minutes){' '}
              <input
                type="number"
                name="learning"
                min={0}
                max={1440}
                required
                defaultValue={entry?.learning ?? 0}
              />
            </label>
            <button type="submit" className="landing-btn self-start" disabled={usage.pending}>
              {usage.pending ? 'Saving…' : 'Save daily totals'}
            </button>
          </form>
          {status && <p role="status">{status}</p>}
          {error && <p role="alert">{error}</p>}
        </section>
      </div>
      <article className="adaptive-panel adaptive-achievement">
        <span className="adaptive-icon">
          <Trophy aria-hidden="true" />
        </span>
        <div>
          <h3>Daily achievement summary</h3>
          {signedIn ? (
            daily.data?.report.achievements.length
              ? <ul>{daily.data.report.achievements.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p>No recorded achievements today.</p>
          ) : reduction > 0 || milestones > 0 ? (
            <p>
              {name}{' '}
              {[
                reduction > 0
                  ? 'spent ' + reduction + '% less time on social apps than yesterday'
                  : '',
                milestones > 0
                  ? 'completed ' +
                    milestones +
                    ' learning ' +
                    (milestones === 1 ? 'milestone' : 'milestones')
                  : '',
              ]
                .filter(Boolean)
                .join(' and ')}{' '}
              today.
            </p>
          ) : (
            <p>
              Complete a learning milestone or log two days of social media time to see your daily
              progress here.
            </p>
          )}
        </div>
      </article>
    </section>
  );
}

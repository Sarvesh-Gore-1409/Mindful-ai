import { useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MetricChart } from '@/components/charts/MetricChart';
import { genZCareerPaths as careerPaths } from './careerPaths';
import { useRewards, rewards } from '@/store/gamification-preview.store';
import { useWorkspace } from '@/features/auth/workspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { ProgressAnalytics } from '@/features/analytics/ProgressAnalytics';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import {
  emptyPlan,
  getScheduleStatus,
  localDayKey,
  planSchema,
} from '@/features/workspace/timetable';
import { gamesSchema } from '@/features/workspace/games';
import { ReportCard } from './ReportCard';
import { useGenZWorkspace } from './useGenZWorkspace';

export function GenZAchievements() {
  const { events, points, owner, snapshot } = useRewards();
  const types = Object.values(events);
  const count = (kind: (typeof types)[number]) => types.filter((item) => item === kind).length;
  const previewBadges = [
    ['First Focus', 'Complete one focus session.', count('focus') >= 1],
    ['Focus Champion', 'Complete three focus sessions.', count('focus') >= 3],
    ['Mindful Beginner', 'Earn your first XP.', points > 0],
    ['Mind Game Explorer', 'Save a score from a mind game.', count('game') >= 1],
    ['Curious Mind', 'Save scores from three different games.', count('game') >= 3],
    ['Career Pathfinder', 'Complete your first roadmap milestone.', count('milestone') >= 1],
    ['Consistent Learner', 'Complete three roadmap milestones.', count('milestone') >= 3],
    ['Offline Explorer', 'Complete an offline activity.', count('offline') >= 1],
  ] as const;
  const badges = previewBadges.map(([name, rule, earned]) =>
    [name, rule, owner ? snapshot?.achievements.includes(name) : earned] as const,
  );
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Celebrate your <em>progress.</em>
        </h1>
        <p>
          <Trophy size={16} aria-hidden="true" /> {owner && !snapshot ? '—' : points} XP ·{' '}
          {badges.filter((badge) => badge[2]).length} badges earned
        </p>
      </header>
      <div className="card-grid">
        {badges.map(([name, rule, earned]) => (
          <article className="genz-card" key={name}>
            <span className="genz-tile-icon">
              <Award size={19} aria-hidden="true" />
            </span>
            <h2>{name}</h2>
            <p>{rule}</p>
            <strong>{owner && !snapshot ? '—' : earned ? 'Earned' : 'Available'}</strong>
          </article>
        ))}
      </div>
      <Link to="/dashboard/progress">Return to my progress report</Link>
    </div>
  );
}

export function GenZProgress() {
  const { signedIn } = useWorkspaceSync();
  if (signedIn) {
    return (
      <div className="genz-dashboard">
        <header className="genz-masthead">
          <p className="genz-kicker">Progress report</p>
          <h1>See how far <em>you’ve come.</em></h1>
        </header>
        <ProgressAnalytics exportReport />
      </div>
    );
  }
  return <GenZProgressPreview />;
}

function GenZProgressPreview() {
  const { profile } = useGenZWorkspace();
  const [range, setRange] = useState(7);
  const { events, points, focusSessions } = useRewards();
  const timetable = useWorkspace('timetable', planSchema, emptyPlan).value;
  const games = useWorkspace('games', gamesSchema, {}).value;
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  }).value;
  const since = new Date();
  since.setDate(since.getDate() - range + 1);
  const first = localDayKey(since);
  const data = Object.entries(browsing.estimates)
    .filter(([date]) => date >= first)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, minutes]) => ({ date, minutes }));
  const activity = Object.entries(timetable.activityLog ?? {}).filter(
    ([key]) => key.slice(0, 10) >= first,
  );
  const completed = activity.filter(([, state]) => state === 'completed').length;
  const skipped = activity.length - completed;
  const today = new Date();
  const schedule = getScheduleStatus(timetable, today);
  const pending = schedule.rows.filter(
    (row) => !timetable.activityLog?.[[localDayKey(today), row.start, row.end, row.kind].join('|')],
  ).length;
  const tracked = new Map<string, { date: string; completed: number; learning: number }>();
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  for (const [key, status] of activity) {
    if (status !== 'completed') continue;
    const [date, start, end, kind] = key.split('|');
    if (!date || !start || !end) continue;
    const row = tracked.get(date) ?? { date, completed: 0, learning: 0 };
    row.completed++;
    if (kind === 'learning') row.learning += (1440 + minutes(end) - minutes(start)) % 1440;
    tracked.set(date, row);
  }
  const taskDays = [...tracked.values()].sort((a, b) => a.date.localeCompare(b.date));
  const usage = new Map(data.map(({ date, minutes }) => [date, minutes]));
  const byDate = new Map(taskDays.map(({ date, learning }) => [date, learning]));
  const comparison = [...new Set([...usage.keys(), ...byDate.keys()])].sort().map((date) => ({
    date,
    minutes: usage.get(date) ?? null,
    learning: byDate.get(date) ?? null,
  }));
  const learningMinutes = taskDays.reduce((sum, row) => sum + row.learning, 0);
  const rescheduled = Object.entries(timetable.reschedules ?? {})
    .filter(([day]) => day >= first && day <= localDayKey(today))
    .reduce((total, [, count]) => total + count, 0);
  const plannedToday = schedule.rows
    .filter(({ kind }) => kind === 'learning')
    .reduce((total, { start, end }) => total + ((1440 + minutes(end) - minutes(start)) % 1440), 0);
  const focusMinutes = Object.values(focusSessions)
    .filter((session) => session.day >= first)
    .reduce((sum, session) => sum + session.minutes, 0);
  const sessions = Object.values(events).filter((kind) => kind === 'focus').length;
  const career = careerPaths.find(({ id }) => id === profile.path);
  const milestones =
    career?.topics.filter((_, index) => events['milestone:' + career.id + '-' + index]).length ?? 0;
  const count = Object.values(games).reduce((total, result) => total + (result?.played ?? 0), 0);
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Progress report</p>
        <h1>
          See how far <em>you’ve come.</em>
        </h1>
      </header>
      <label className="field self-start">
        Reporting period
        <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </label>
      <div className="card-grid">
        <article className="genz-card">
          <h2>Timetable</h2>
          <p>
            <strong>{completed}</strong> completed · {skipped} skipped · {pending} pending today ·{' '}
            {rescheduled} rescheduled in this period
          </p>
          <Link to="/dashboard/timetable">Open timetable</Link>
        </article>
        <article className="genz-card">
          <h2>Focus</h2>
          <p>
            <strong>{sessions}</strong> completed sessions, all time. {focusMinutes} focus minutes
            and {Math.round(learningMinutes / 6) / 10} learning hours in this period.
          </p>
          <Link to="/dashboard/focus">Start a focus session</Link>
        </article>
        <article className="genz-card">
          <h2>Career and learning</h2>
          <p>
            {career
              ? career.title + ' · ' + milestones + ' of ' + career.topics.length + ' milestones'
              : 'Choose a career direction to start tracking milestones.'}
          </p>
          <Link to={career ? '/dashboard/roadmap' : '/dashboard/career'}>
            {career ? 'View roadmap' : 'Discover careers'}
          </Link>
        </article>
        <article className="genz-card">
          <h2>Knowledge XP</h2>
          <p>
            <strong>{points}</strong> total XP · {count} game rounds saved
          </p>
          <Link to="/dashboard/achievements">Explore achievements</Link>
        </article>
      </div>
      <p>{taskDays.length} active days with completed activities in this period.</p>
      <ReportCard
        report={{
          period: first + ' to ' + localDayKey(today),
          name: profile.previewName,
          summary: completed
            ? 'Keep building on the activities you completed.'
            : 'Your growth journey starts with one small activity.',
          rows: [
            ['Completed timetable activities', String(completed)],
            ['Completed learning time', learningMinutes + ' min'],
            ['Learning planned today', plannedToday + ' min'],
            ['Rescheduled planned blocks', String(rescheduled)],
            ['Career milestones', String(milestones)],
            ['Focus sessions · all time', String(sessions)],
            ['Game rounds · all time', String(count)],
            ['Total XP', String(points)],
          ],
        }}
        browsingMinutes={
          data.length ? data.reduce((sum, item) => sum + item.minutes, 0) : undefined
        }
      />
      <MetricChart
        title="Learning and recreational screen time"
        description="Learning comes from completed timetable blocks. Browsing values are manual estimates. Blank days have no entry."
        data={comparison}
        sample={false}
        series={[
          { key: 'learning', label: 'Completed learning (min)' },
          { key: 'minutes', label: 'Estimated browsing (min)', color: 'var(--secondary-accent)' },
        ]}
      />
      <MetricChart
        title="Daily consistency"
        description="Number of timetable activities you marked complete."
        data={taskDays}
        sample={false}
        series={[{ key: 'completed', label: 'Completed tasks' }]}
      />
      <MetricChart
        title="Estimated recreational browsing"
        description="Manual entries during the selected period."
        data={data}
        sample={false}
        series={[{ key: 'minutes', label: 'Estimated minutes' }]}
      />
      <div className="card-grid">
        <section className="panel stack">
          <h2>Game history</h2>
          {count ? (
            <ul className="stack">
              {Object.entries(games).map(
                ([name, game]) =>
                  game && (
                    <li key={name}>
                      {name} · {game.played} played · best {game.best}%
                    </li>
                  ),
              )}
            </ul>
          ) : (
            <p>Save your first game score to start your history.</p>
          )}
          <Link to="/dashboard/games">Choose a game</Link>
        </section>
        <section className="panel stack">
          <h2>XP history</h2>
          {points ? (
            <ul className="stack">
              {Object.entries(events)
                .slice(-10)
                .reverse()
                .map(([id, kind]) => (
                  <li key={id}>
                    {kind} · +{rewards[kind]} XP
                  </li>
                ))}
            </ul>
          ) : (
            <p>Complete a first learning, game or focus milestone to earn XP.</p>
          )}
          <Link to="/dashboard/assistant?topic=progress">Ask Mochi about progress</Link>
        </section>
      </div>
    </div>
  );
}

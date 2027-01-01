import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MetricChart } from '@/components/charts/MetricChart';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { ReportCard } from '@/features/genz/ReportCard';
import { minuteLabel, useAnalytics, type Analytics, type AnalyticsPeriod } from './analytics-api';

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const percentLabel = (value: number | null | undefined) =>
  value == null ? 'Not enough data' : `${value > 0 ? '+' : ''}${format.format(value)}%`;
const periodNames: Record<AnalyticsPeriod, string> = {
  daily: 'Today',
  weekly: 'Last 7 days',
  monthly: 'This month',
};

export function StandardProgressAnalytics() {
  return <ProgressAnalytics exportReport />;
}

export function ProgressAnalytics({ exportReport = false }: { exportReport?: boolean }) {
  const { signedIn, account } = useWorkspaceSync();
  const [period, setPeriod] = useState<AnalyticsPeriod>('weekly');
  const analytics = useAnalytics(period);
  if (!signedIn) return null;
  return (
    <section className="stack" aria-label="Account progress analytics">
      <label className="field self-start">
        Reporting period
        <select
          value={period}
          onChange={(event) => setPeriod(event.target.value as AnalyticsPeriod)}
        >
          {Object.entries(periodNames).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {analytics.isError && (
        <div className="inset action-row" role="alert">
          <span>{accountError(analytics.error)}</span>
          <button className="btn-secondary" type="button" onClick={() => void analytics.refetch()}>
            Retry
          </button>
        </div>
      )}
      {analytics.isPending && <p role="status">Loading your progress…</p>}
      {analytics.data && (
        <AnalyticsResults
          analytics={analytics.data}
          exportReport={exportReport}
          name={account?.name}
        />
      )}
    </section>
  );
}

function AnalyticsResults({
  analytics,
  exportReport,
  name,
}: {
  analytics: Analytics;
  exportReport: boolean;
  name?: string;
}) {
  const { days, totals, focusScore, report, roadmap, detox, games } = analytics;
  const period =
    analytics.from === analytics.through
      ? analytics.from
      : `${analytics.from} to ${analytics.through}`;
  const rangeLabel = `${period} · ${analytics.timezone}`;
  const data = days.map(({ date, ...row }) => ({ date: date.slice(5), ...row }));
  const browsing = data.some((row) => row.browserMinutes != null) ? data : [];
  const phone = data.some((row) => row.manualPhoneMinutes != null) ? data : [];
  const goals = data.some(
    ({ learningMinutes, focusMinutes, plannedTasks, completedTasks, skippedTasks }) =>
      learningMinutes > 0 ||
      focusMinutes > 0 ||
      plannedTasks > 0 ||
      completedTasks > 0 ||
      skippedTasks > 0,
  )
    ? data
    : [];
  return (
    <>
      <div className="card-grid">
        <article className="panel stack">
          <h2>Measured browser activity</h2>
          <p>
            <strong>{minuteLabel(totals.browserMinutes)}</strong> active in this period
          </p>
          <p>
            {minuteLabel(totals.productiveMinutes)} productive ·{' '}
            {minuteLabel(totals.recreationalMinutes)} recreational
          </p>
        </article>
        <article className="panel stack">
          <h2>Learning and focus</h2>
          <p>
            <strong>{minuteLabel(totals.learningMinutes)}</strong> completed timetable learning
          </p>
          <p>
            {minuteLabel(totals.focusMinutes)} timed focus · {totals.focusSessions} completed focus
            sessions
          </p>
          {totals.reportedFocusMinutes > 0 && (
            <p>{minuteLabel(totals.reportedFocusMinutes)} previously reported focus</p>
          )}
          <Link to="/dashboard/focus">Open focus timer</Link>
        </article>
        <article className="panel stack">
          <h2>Timetable progress</h2>
          <p>
            <strong>{totals.completedTasks}</strong> completed · {totals.skippedTasks} skipped ·{' '}
            {totals.plannedTasks} recorded tasks
          </p>
          <p>
            Historical counts use saved activity outcomes. Today also includes tasks that were
            scheduled and are now due.
          </p>
          <Link to="/dashboard/timetable">Open timetable</Link>
        </article>
        <article className="panel stack">
          <h2>Career roadmap</h2>
          {roadmap.total > 0 ? (
            <p>
              <strong>{roadmap.completed}</strong> of {roadmap.total} milestones complete on the
              current roadmap
            </p>
          ) : (
            <p>Complete a career plan to track its roadmap.</p>
          )}
          <Link to="/dashboard/roadmap">Open roadmap</Link>
        </article>
        <article className="panel stack">
          <h2>Digital detox progress</h2>
          <p>Baseline {minuteLabel(detox.baselineMinutes)} per day</p>
          <p>
            Measured average {minuteLabel(detox.currentAverageMinutes)} across {detox.measuredDays}{' '}
            days
          </p>
          <p>Change toward reduction {percentLabel(detox.improvementPercent)}</p>
          <Link to="/dashboard/detox">Open detox plan</Link>
        </article>
        <article className="panel stack">
          <h2>Manually entered phone use</h2>
          <p>
            <strong>{minuteLabel(totals.manualPhoneMinutes)}</strong> logged in this period
          </p>
          <p>Phone estimates use the totals you enter from your device.</p>
        </article>
      </div>
      <article className="panel stack">
        <h2>Focus Score</h2>
        <p>
          {focusScore.value == null ? (
            'Not enough recorded activity to calculate a score.'
          ) : (
            <strong>{format.format(focusScore.value)} / 100</strong>
          )}
        </p>
        {focusScore.components.length > 0 && (
          <>
            <p>
              The score averages available components using their weights. Missing components are
              excluded.
            </p>
            <ul>
              {focusScore.components.map((part) => (
                <li key={part.label}>
                  <strong>{part.label}</strong> ·{' '}
                  {part.percent == null ? 'No evidence' : `${format.format(part.percent)} / 100`}
                  {' · '}
                  {format.format(part.weight)}% weight. {part.detail}
                </li>
              ))}
            </ul>
          </>
        )}
      </article>
      <div className="chart-grid">
        <MetricChart
          title="Measured browsing by day"
          description="Active browser time from the connected Chrome extension."
          sample={false}
          data={browsing}
          series={[
            { key: 'browserMinutes', label: 'Active (min)' },
            { key: 'productiveMinutes', label: 'Productive (min)', color: 'var(--secondary-ink)' },
            {
              key: 'recreationalMinutes',
              label: 'Recreational (min)',
              color: 'var(--secondary-accent)',
            },
          ]}
        />
        <MetricChart
          title="Learning and focus by day"
          description="Completed timetable learning and completed timed focus sessions are separate measures."
          sample={false}
          data={goals}
          kind="bar"
          series={[
            { key: 'learningMinutes', label: 'Learning (min)' },
            { key: 'focusMinutes', label: 'Timed focus (min)', color: 'var(--secondary-ink)' },
          ]}
        />
        <MetricChart
          title="Timetable consistency"
          description="Completed and skipped timetable tasks."
          sample={false}
          data={goals}
          kind="bar"
          series={[
            { key: 'completedTasks', label: 'Completed' },
            { key: 'skippedTasks', label: 'Skipped', color: 'var(--secondary-accent)' },
          ]}
        />
        <MetricChart
          title="Manually entered phone usage"
          description="Phone totals entered by you for each day."
          sample={false}
          data={phone}
          series={[{ key: 'manualPhoneMinutes', label: 'Phone estimate (min)' }]}
        />
        <MetricChart
          title="Roadmap completions by day"
          description="Concepts completed on the current roadmap during the selected dates."
          sample={false}
          data={data.some((row) => row.roadmapCompletions > 0) ? data : []}
          kind="bar"
          series={[{ key: 'roadmapCompletions', label: 'Concepts completed' }]}
        />
      </div>
      <article className="panel stack">
        <h2>Most-used websites</h2>
        {analytics.topWebsites.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Website</th>
                  <th scope="col">Category</th>
                  <th scope="col">Active time</th>
                </tr>
              </thead>
              <tbody>
                {analytics.topWebsites.map(({ domain, category, activeMilliseconds }) => (
                  <tr key={domain}>
                    <th scope="row">{domain}</th>
                    <td>{category}</td>
                    <td>{minuteLabel(activeMilliseconds / 60_000)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No measured website activity in this period.</p>
        )}
      </article>
      <div className="card-grid">
        <article className="panel stack">
          <h2>Educational games</h2>
          <p>
            {totals.gameRounds} reported rounds
            {totals.gameRounds === 0 || totals.bestGameScore == null
              ? ''
              : ` · best score ${totals.bestGameScore}`}
          </p>
          {games.length ? (
            <ul>
              {games.map((game) => (
                <li key={game.name}>
                  {game.name} · {game.rounds} played
                  {game.bestScore == null ? '' : ` · best ${game.bestScore}`}
                  {game.answered
                    ? ` · ${game.correct ?? 0} of ${game.answered} answers correct`
                    : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p>No game rounds recorded in this period.</p>
          )}
          <Link to="/dashboard/games">Choose a game</Link>
        </article>
        <article className="panel stack">
          <h2>Progress report</h2>
          <p>{rangeLabel}</p>
          <p>
            {analytics.period === 'daily'
              ? 'Change across the last two complete days'
              : 'Change over equal periods of complete days'}
          </p>
          <dl>
            <div>
              <dt>Timed focus change</dt>
              <dd>{percentLabel(report.focusChangePercent)}</dd>
            </div>
            <div>
              <dt>Learning change</dt>
              <dd>{percentLabel(report.learningChangePercent)}</dd>
            </div>
            <div>
              <dt>Recreational browsing reduction</dt>
              <dd>{percentLabel(report.recreationReductionPercent)}</dd>
            </div>
          </dl>
          <h3>Achievements</h3>
          {report.achievements.length ? (
            <ul>
              {report.achievements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p>Completed activities and achievements will appear here.</p>
          )}
          {report.recommendations.length > 0 && (
            <>
              <h3>Suggested next steps</h3>
              <ul>
                {report.recommendations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
          <Link to="/dashboard/assistant?topic=progress">Ask Mochi about progress</Link>
        </article>
      </div>
      {exportReport && (
        <ReportCard
          report={{
            period: rangeLabel,
            name,
            summary:
              report.achievements.join(' ') || 'No new achievements recorded in this period.',
            rows: [
              ['Timetable tasks completed', String(totals.completedTasks)],
              ['Completed timetable learning', minuteLabel(totals.learningMinutes)],
              ['Timed focus', minuteLabel(totals.focusMinutes)],
              ['Focus Score', focusScore.value == null ? 'No score' : `${focusScore.value} / 100`],
              ['Roadmap milestones completed', `${roadmap.completed} / ${roadmap.total}`],
              ['Educational game rounds', String(totals.gameRounds)],
            ],
          }}
        />
      )}
    </>
  );
}

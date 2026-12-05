import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrowsingPlan } from '@/features/workspace/BrowsingPlan';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { MetricChart } from '@/components/charts/MetricChart';
import { useWorkspace } from '@/features/auth/workspace';
import { localDayKey } from '@/features/workspace/timetable';
import { AppUsage } from './AppUsage';
import { useGenZWorkspace } from './useGenZWorkspace';

const websites = [
  ['youtube.com', 'Recreation', 80, 4],
  ['instagram.com', 'Recreation', 45, 3],
  ['chatgpt.com', 'Unclassified', 40, 2],
  ['github.com', 'Learning', 35, 2],
  ['Other websites', 'Unclassified', 30, 3],
] as const;

export function GenZScreenTime() {
  const { journey, profile } = useGenZWorkspace();
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  });
  const [range, setRange] = useState(7);
  const since = new Date();
  since.setDate(since.getDate() - range + 1);
  const first = localDayKey(since);
  const data = Object.entries(browsing.value.estimates)
    .filter(([date]) => date >= first)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, minutes]) => ({ date, minutes }));
  const total = websites.reduce((sum, [, , minutes]) => sum + minutes, 0);
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Screen-time analytics</p>
        <h1>
          Understand your <em>digital habits.</em>
        </h1>
      </header>
      <div className="card-grid">
        <article className="genz-card">
          <h2>Measured browser usage</h2>
          <p>
            Connect a consent-based extension when one is available. Until then, you can record your
            estimates below.
          </p>
          <Link to="/dashboard/privacy">Monitoring preferences</Link>
        </article>
        <article className="genz-card">
          <h2>Your starting estimate</h2>
          <p>
            {journey.estimated === undefined
              ? 'Share a typical day with Mira to set a baseline.'
              : journey.estimated + ' min on a typical day, estimated during setup.'}
          </p>
          <Link to="/dashboard/assistant?topic=digital%20habits">Discuss my screen habits</Link>
        </article>
      </div>
      <BrowsingPlan />
      <AppUsage target={profile.reduction} />
      <label className="field self-start">
        Date range
        <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </label>
      <MetricChart
        title="Your estimated recreational browsing"
        description="Totals you entered manually."
        data={data}
        sample={false}
        series={[{ key: 'minutes', label: 'Estimated minutes' }]}
      />
      <details className="panel">
        <summary>See an example browser report</summary>
        <div className="stack">
          <h2>Most-used websites · Sample data</h2>
          <p>Fictional activity to show what a connected browser report can include.</p>
          <MetricChart
            title="Usage by category · Sample data"
            description="Fictional minutes for one day."
            data={[{ date: 'Example day', learning: 35, recreation: 125, unclassified: 70 }]}
            series={[
              { key: 'learning', label: 'Learning' },
              { key: 'recreation', label: 'Recreation', color: 'var(--secondary-accent)' },
              { key: 'unclassified', label: 'Unclassified', color: 'var(--reward)' },
            ]}
            kind="donut"
          />
          <div className="workspace-table">
            <table>
              <caption className="sr-only">Example website report</caption>
              <thead>
                <tr>
                  <th scope="col">Website</th>
                  <th scope="col">Category</th>
                  <th scope="col">Minutes</th>
                  <th scope="col">Share</th>
                  <th scope="col">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {websites.map(([site, category, minutes, sessions]) => (
                  <tr key={site}>
                    <th scope="row">{site}</th>
                    <td>{category}</td>
                    <td>{minutes}</td>
                    <td>{Math.round((100 * minutes) / total)}%</td>
                    <td>{sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  );
}

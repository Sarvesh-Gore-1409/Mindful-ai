import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrowsingPlan } from '@/features/workspace/BrowsingPlan';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { MetricChart } from '@/components/charts/MetricChart';
import { useWorkspace } from '@/features/auth/workspace';
import { localDayKey } from '@/features/workspace/timetable';
import { AppUsage } from './AppUsage';
import { useGenZWorkspace } from './useGenZWorkspace';
import { MeasuredActivityPanel } from '@/features/activity/MeasuredActivityPanel';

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
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Screen-time analytics</p>
        <h1>
          Understand your <em>digital habits.</em>
        </h1>
      </header>
      <MeasuredActivityPanel />
      <div className="card-grid">
        <article className="genz-card">
          <h2>Measured browser usage</h2>
          <p>
            Live foreground browser activity appears above when monitoring is enabled. Phone usage
            estimates remain separate below.
          </p>
          <Link to="/dashboard/privacy">Monitoring preferences</Link>
        </article>
        <article className="genz-card">
          <h2>Your starting estimate</h2>
          <p>
            {journey.estimated === undefined
              ? 'Share a typical day with Mochi to set a baseline.'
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
    </div>
  );
}

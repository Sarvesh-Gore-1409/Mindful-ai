import { useState } from 'react';
import { MetricChart, type Series } from '@/components/charts/MetricChart';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { BrowsingPlan } from '@/features/workspace/BrowsingPlan';
import { sampleAnalytics } from './sample-analytics';

const usage: Series[] = [
  { key: 'learning', label: 'Learning minutes' },
  { key: 'recreation', label: 'Recreational minutes', color: 'var(--secondary-accent)' },
];

export function AnalyticsPage() {
  const [range, setRange] = useState('7');
  const data = range === '0' ? [] : sampleAnalytics.slice(-Number(range));
  return (
    <div className="stack">
      <PreviewHeading title="Analytics & Reports">
        Explore fictional sample data for November 2026.
      </PreviewHeading>
      <BrowsingPlan />
      <h2>Example browser and wellness charts</h2>
      <label className="field self-start">
        Date range
        <select value={range} onChange={(event) => setRange(event.target.value)}>
          <option value="7">Last 7 sample days</option>
          <option value="3">Last 3 sample days</option>
          <option value="0">Range with no sample activity</option>
        </select>
      </label>
      <div className="chart-grid">
        <MetricChart
          title="Daily browser usage"
          description="Illustrative daily minutes across all browsing categories."
          data={data}
          series={[{ key: 'usage', label: 'Total minutes' }]}
        />
        <MetricChart
          title="Productive and recreational browsing"
          description="Illustrative daily browsing minutes by sample category."
          data={data}
          series={usage}
          kind="bar"
        />
        <MetricChart
          title="Focus sessions"
          description="Sample focus sessions per day."
          data={data}
          series={[{ key: 'focus', label: 'Sessions' }]}
          kind="bar"
        />
        <MetricChart
          title="Website category distribution"
          description="Sample browsing minutes summed over the selected dates."
          data={data}
          series={usage}
          kind="donut"
        />
        <MetricChart
          title="Tapering progress"
          description="Illustrative daily recreational browsing during a gradual reduction."
          data={data}
          series={[{ key: 'taper', label: 'Recreational minutes' }]}
        />
        <MetricChart
          title="Learning milestone progress"
          description="Illustrative cumulative completions by day."
          data={data}
          series={[{ key: 'milestones', label: 'Completions' }]}
        />
        <MetricChart
          title="Weekly digital wellness"
          description="Fictional self-reported wellness scores on a 0–100 scale."
          data={data}
          series={[{ key: 'wellness', label: 'Illustrative score' }]}
        />
        <MetricChart
          title="Habit consistency"
          description="Illustrative cumulative days with a personal goal met."
          data={data}
          series={[{ key: 'habit', label: 'Goal days' }]}
          kind="bar"
        />
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { MetricChart, type Series } from '@/components/charts/MetricChart';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { useWorkspace } from '@/features/auth/workspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { usageSchema, type Usage } from '@/features/adaptive/metrics';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { BrowsingPlan } from '@/features/workspace/BrowsingPlan';
import { useRewards } from '@/store/gamification-preview.store';
import { sampleAnalytics, type SampleDay } from './sample-analytics';
import { MeasuredActivityPanel } from '@/features/activity/MeasuredActivityPanel';
import { ProgressAnalytics } from './ProgressAnalytics';

const usage: Series[] = [
  { key: 'learning', label: 'Learning minutes' },
  { key: 'recreation', label: 'Recreational minutes', color: 'var(--secondary-accent)' },
];
const initialUsage: Usage = { days: {} };

export function AnalyticsPage() {
  const sync = useWorkspaceSync();
  if (sync.signedIn) {
    return (
      <div className="stack">
        <PreviewHeading title="Analytics & Reports" eyebrow="Your account">
          Browse your measured browser activity and saved progress by day, week, or month.
        </PreviewHeading>
        <ProgressAnalytics />
        <BrowsingPlan />
      </div>
    );
  }
  return <AnalyticsPreview />;
}

function AnalyticsPreview() {
  const [range, setRange] = useState('7');
  const [showSample, setShowSample] = useState(false);
  const sync = useWorkspaceSync();
  const browsing = useWorkspace('browsing', browsingSchema, baseBrowsing).value;
  const dailyUsage = useWorkspace('dailyUsage', usageSchema, initialUsage).value;
  const { focusSessions, milestoneDays, events } = useRewards();

  const recordedDays = useMemo<SampleDay[]>(() => {
    const dates = new Set<string>([
      ...Object.keys(browsing.estimates),
      ...Object.keys(dailyUsage.days),
      ...Object.values(focusSessions).map((item) => item.day),
      ...Object.entries(milestoneDays)
        .filter(([id]) => events[id] === 'milestone')
        .map(([, date]) => date),
    ]);
    const sorted = [...dates].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    const goalTarget = browsing.detox?.targets[1] ?? browsing.target;

    return sorted.reduce<SampleDay[]>((acc, dayKey) => {
      const estimate = browsing.estimates[dayKey];
      const dayEntry = dailyUsage.days[dayKey];
      const recreation = estimate ?? dayEntry?.social ?? 0;
      const learning = dayEntry?.learning ?? 0;
      const totalUsage = Math.max(recreation + learning, dayEntry?.phone ?? 0);
      const focus = Object.values(focusSessions).filter((item) => item.day === dayKey).length;
      const dayMilestones = Object.entries(milestoneDays).filter(
        ([id, date]) => date === dayKey && events[id] === 'milestone',
      ).length;
      const prev = acc.at(-1);
      const milestones = (prev?.milestones ?? 0) + dayMilestones;
      const metGoal = (estimate !== undefined || dayEntry !== undefined) && recreation <= goalTarget;
      const habit = (prev?.habit ?? 0) + (metGoal ? 1 : 0);
      const wellness = Math.max(
        0,
        Math.min(
          100,
          Math.round(55 + (recreation <= goalTarget ? 20 : -10) + Math.min(25, focus * 12 + learning / 5)),
        ),
      );
      acc.push({
        date: dayKey.slice(5),
        usage: totalUsage,
        learning,
        recreation,
        focus,
        taper: recreation,
        milestones,
        wellness,
        habit,
      });
      return acc;
    }, []);
  }, [browsing, dailyUsage.days, events, focusSessions, milestoneDays]);

  const hasRecorded = recordedDays.length > 0;
  const showingSample = showSample || (!sync.signedIn && !hasRecorded);
  const source = hasRecorded && !showSample ? recordedDays : showingSample ? sampleAnalytics : [];
  const count = Number(range);
  const data = count === 0 ? [] : source.slice(-count);

  return (
    <div className="stack">
      <PreviewHeading
        title="Analytics & Reports"
        eyebrow={
          sync.signedIn
            ? showingSample
              ? 'Your account · illustrative sample preview'
              : 'Your account'
            : undefined
        }
      >
        {hasRecorded && !showingSample
          ? 'Charts reflect manual screen-time entries, focus sessions, and completed milestones. Measured browser activity is reported separately above.'
          : sync.signedIn && !showingSample
            ? 'No manual screen-time entries or focus sessions recorded yet. Log an estimate above or check the box below to view illustrative sample charts.'
            : 'Explore fictional sample data for November 2026.'}
      </PreviewHeading>
      <MeasuredActivityPanel />
      <BrowsingPlan />
      <div className="action-row">
        <h2>
          {hasRecorded && !showingSample
            ? 'Your manual screen-time and wellness charts'
            : showingSample
              ? 'Example wellness charts'
              : 'Your manual screen-time and wellness charts'}
        </h2>
        {(hasRecorded || sync.signedIn) && (
          <label className="choice">
            <input
              type="checkbox"
              checked={showSample}
              onChange={(event) => setShowSample(event.target.checked)}
            />{' '}
            Show illustrative November 2026 sample data
          </label>
        )}
      </div>
      <label className="field self-start">
        Date range
        <select value={range} onChange={(event) => setRange(event.target.value)}>
          <option value="7">
            {showingSample ? 'Last 7 sample days' : 'Last 7 recorded days'}
          </option>
          <option value="3">
            {showingSample ? 'Last 3 sample days' : 'Last 3 recorded days'}
          </option>
          <option value="0">Range with no activity</option>
        </select>
      </label>
      <div className="chart-grid">
        <MetricChart
          title="Manual screen-time entries"
          description={
            !showingSample
              ? 'Manually entered browsing estimates and phone usage; measured browser time is shown above.'
              : 'Illustrative daily screen-time minutes.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'usage', label: 'Total minutes' }]}
        />
        <MetricChart
          title="Manual learning and recreation entries"
          description={
            !showingSample
              ? 'Manually entered learning and recreational minutes by day.'
              : 'Illustrative daily minutes by sample category.'
          }
          sample={showingSample}
          data={data}
          series={usage}
          kind="bar"
        />
        <MetricChart
          title="Focus sessions"
          description={
            !showingSample
              ? 'Completed focus sessions recorded on your account.'
              : 'Sample focus sessions per day.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'focus', label: 'Sessions' }]}
          kind="bar"
        />
        <MetricChart
          title="Manual category distribution"
          description={
            !showingSample
              ? 'Sum of manually entered learning and recreational minutes over selected dates.'
              : 'Sample screen-time minutes summed over the selected dates.'
          }
          sample={showingSample}
          data={data}
          series={usage}
          kind="donut"
        />
        <MetricChart
          title="Tapering progress"
          description={
            !showingSample
              ? 'Your saved daily recreational browsing estimates.'
              : 'Illustrative daily recreational browsing during a gradual reduction.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'taper', label: 'Recreational minutes' }]}
        />
        <MetricChart
          title="Learning milestone progress"
          description={
            !showingSample
              ? 'Cumulative roadmap milestones completed by date.'
              : 'Illustrative cumulative completions by day.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'milestones', label: 'Completions' }]}
        />
        <MetricChart
          title="Weekly digital wellness"
          description={
            !showingSample
              ? 'Derived index (0–100) from your recorded target adherence and focus minutes.'
              : 'Fictional self-reported wellness scores on a 0–100 scale.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'wellness', label: !showingSample ? 'Wellness index' : 'Illustrative score' }]}
        />
        <MetricChart
          title="Habit consistency"
          description={
            !showingSample
              ? 'Cumulative days your logged recreational browsing stayed within target.'
              : 'Illustrative cumulative days with a personal goal met.'
          }
          sample={showingSample}
          data={data}
          series={[{ key: 'habit', label: 'Goal days' }]}
          kind="bar"
        />
      </div>
    </div>
  );
}

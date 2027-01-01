import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MetricChart, type Series } from '@/components/charts/MetricChart';
import { useMeasuredActivity } from './activity-api';

const categorySeries: Series[] = [
  { key: 'educational', label: 'Educational' },
  { key: 'productive', label: 'Productive', color: 'var(--secondary-accent)' },
  { key: 'social-media', label: 'Social media', color: 'var(--reward)' },
  { key: 'entertainment', label: 'Entertainment', color: 'var(--muted-text)' },
  { key: 'communication', label: 'Communication', color: 'var(--primary-accent)' },
  { key: 'other', label: 'Other', color: 'var(--border)' },
];

function durationLabel(milliseconds: number) {
  return milliseconds > 0 && milliseconds < 60_000 ? '<1 min' : `${Math.round(milliseconds / 60_000)} min`;
}

export function MeasuredActivityPanel() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const query = useMeasuredActivity(period);
  const payload = query.data;
  const report = payload?.report;
  const data = report?.buckets.map((bucket) => ({
    date: bucket.key,
    usage: Math.round(bucket.totals.activeMilliseconds / 60_000),
    productive: Math.round(bucket.totals.productiveMilliseconds / 60_000),
    recreation: Math.round(bucket.totals.recreationalMilliseconds / 60_000),
    ...Object.fromEntries(Object.entries(bucket.totals.categories).map(([key, value]) => [key,
      Math.round(value / 60_000)])),
  })) ?? [];
  const categories = categorySeries.map((series) => ({ ...series,
    key: series.key as Series['key'] })).filter(({ key }) =>
    data.some((day) => (day as Record<string, unknown>)[key] !== undefined),
  );
  const hasActivity = Boolean(report && report.totals.activeMilliseconds > 0);

  return (
    <section className="stack" aria-labelledby="measured-browser-title">
      <div className="action-row">
        <div>
          <h2 id="measured-browser-title">Measured browser activity</h2>
          <p>Website domains and active time reported by your consent-based Chrome extension.</p>
        </div>
        <label className="field self-start">
          Reporting period
          <select value={period} onChange={(event) => setPeriod(event.target.value as 'weekly' | 'monthly')}>
            <option value="weekly">Last 7 days</option>
            <option value="monthly">This month</option>
          </select>
        </label>
      </div>
      {!query.signedIn && <p className="inset" role="status">Sign in to view measured browser activity.</p>}
      {query.isFetching && <p role="status">Loading measured activity…</p>}
      {query.isError && <p role="alert">Measured activity is unavailable right now. Refresh to retry.</p>}
      {report && !hasActivity && (
        <p className="inset">No measured browser activity in this period. Connect the extension and enable monitoring in <Link to="/dashboard/privacy">Privacy settings</Link>.</p>
      )}
      {report && hasActivity && (
        <>
          <div className="card-grid">
            <article className="panel"><h3>Total active browser time</h3><strong>{durationLabel(report.totals.activeMilliseconds)}</strong></article>
            <article className="panel"><h3>Productive, including educational</h3><strong>{durationLabel(report.totals.productiveMilliseconds)}</strong></article>
            <article className="panel"><h3>Recreational</h3><strong>{durationLabel(report.totals.recreationalMilliseconds)}</strong></article>
          </div>
          <div className="chart-grid">
            <MetricChart title="Active browser time by day" description="Measured foreground time, with overlaps counted once." data={data}
              sample={false} series={[{ key: 'usage', label: 'Active minutes' }]} />
            <MetricChart title="Measured browser categories" description="Category totals use your saved website customizations." data={data}
              sample={false} series={categories} kind="donut" />
          </div>
          <section className="panel stack">
            <h3>Most-used websites</h3>
            {payload.websites.length === 0 ? <p>No websites recorded in this period.</p> : (
              <div className="workspace-table"><table>
                <caption className="sr-only">Measured most-used websites</caption>
                <thead><tr><th scope="col">Domain</th><th scope="col">Category</th><th scope="col">Active minutes</th></tr></thead>
                <tbody>{payload.websites.map((site) => <tr key={site.domain}>
                  <th scope="row">{site.domain}</th><td>{site.category}</td>
                  <td>{durationLabel(site.activeMilliseconds)}</td>
                </tr>)}</tbody>
              </table></div>
            )}
          </section>
        </>
      )}
      <p className="muted-text">Browser measurements are separate from manually entered phone and app estimates.</p>
    </section>
  );
}

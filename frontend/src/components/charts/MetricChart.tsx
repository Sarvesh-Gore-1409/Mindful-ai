import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Metric } from '@/features/analytics/sample-analytics';

export type Series<K extends string = Metric> = { key: K; label: string; color?: string };

export function MetricChart<K extends string>({
  title,
  description,
  data,
  series,
  kind = 'line',
  sample = true,
}: {
  title: string;
  description: string;
  data: ({ date: string } & Partial<Record<K, number | null>>)[];
  series: Series<K>[];
  sample?: boolean;
  kind?: 'line' | 'bar' | 'donut';
}) {
  const Chart = kind === 'bar' ? BarChart : LineChart;
  const color = (entry: Series<K>) => entry.color ?? 'var(--primary)';
  const donut = series.map((entry) => ({
    name: entry.label,
    value: data.reduce((sum, day) => sum + (day[entry.key] ?? 0), 0),
    fill: color(entry),
  }));
  const tooltip = {
    background: 'var(--card)',
    color: 'var(--foreground)',
    borderColor: 'var(--border)',
    borderRadius: 10,
  };
  return (
    <article className="panel stack chart-panel">
      <h2>{title}</h2>
      <p>{description}</p>
      {data.length ? (
        <>
          <div className="chart-frame" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 300, height: 230 }}
            >
              {kind === 'donut' ? (
                <PieChart accessibilityLayer={false}>
                  <Pie
                    data={donut}
                    rootTabIndex={-1}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="48%"
                    outerRadius="77%"
                    stroke="var(--card)"
                    isAnimationActive={false}
                  />
                  <Tooltip contentStyle={tooltip} itemStyle={{ color: 'var(--foreground)' }} />
                  <Legend />
                </PieChart>
              ) : (
                <Chart data={data} accessibilityLayer={false} margin={{ right: 10 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
                  <XAxis
                    dataKey="date"
                    stroke="var(--muted-text)"
                    tick={{ fontSize: 11 }}
                    tickMargin={8}
                    minTickGap={7}
                  />
                  <YAxis stroke="var(--muted-text)" tick={{ fontSize: 11 }} width={34} />
                  <Tooltip contentStyle={tooltip} itemStyle={{ color: 'var(--foreground)' }} />
                  <Legend />
                  {series.map((entry) =>
                    kind === 'bar' ? (
                      <Bar
                        key={entry.key}
                        dataKey={entry.key}
                        name={entry.label}
                        fill={color(entry)}
                        radius={[5, 5, 0, 0]}
                        isAnimationActive={false}
                      />
                    ) : (
                      <Line
                        key={entry.key}
                        dataKey={entry.key}
                        name={entry.label}
                        stroke={color(entry)}
                        strokeWidth={2.5}
                        activeDot={{ r: 5 }}
                        isAnimationActive={false}
                      />
                    ),
                  )}
                </Chart>
              )}
            </ResponsiveContainer>
          </div>
          <details>
            <summary>{sample ? 'View sample values' : 'View chart values'}</summary>
            <div className="table-scroll">
              <table>
                <caption className="sr-only">{title}</caption>
                <thead>
                  <tr>
                    <th scope="col">{kind === 'donut' ? 'Range' : 'Date'}</th>
                    {series.map((entry) => (
                      <th key={entry.key} scope="col">
                        {entry.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {kind === 'donut' ? (
                    <tr>
                      <th scope="row">Selected dates</th>
                      {donut.map((entry) => (
                        <td key={entry.name}>{entry.value}</td>
                      ))}
                    </tr>
                  ) : (
                    data.map((day) => (
                      <tr key={day.date}>
                        <th scope="row">{day.date}</th>
                        {series.map((entry) => (
                          <td key={entry.key}>{day[entry.key]}</td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className="inset">
          {sample
            ? 'No sample data in this range. Select the last 3 or 7 sample days.'
            : 'No entries in this date range.'}
        </p>
      )}
    </article>
  );
}

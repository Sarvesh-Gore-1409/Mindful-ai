import { useState, type FormEvent } from 'react';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import { MetricChart } from '@/components/charts/MetricChart';
import {
  baseBrowsing,
  browsingSchema,
  appCategories,
  type AppEntry,
} from '@/features/workspace/browsing';
import { localDayKey } from '@/features/workspace/timetable';

export function AppUsage({ target }: { target: number }) {
  const store = useWorkspace('browsing', browsingSchema, { ...baseBrowsing, target });
  const today = localDayKey(new Date());
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<AppEntry['category']>('Social media');
  const [minutes, setMinutes] = useState('');
  const [notice, setNotice] = useState('');
  const entries = store.value.apps ?? [];
  const start = new Date();
  start.setDate(start.getDate() - 6);
  const first = localDayKey(start);
  const recent = entries.filter((entry) => entry.date >= first && entry.date <= today);
  const totals = new Map<
    string,
    { date: string; total: number; social: number; learning: number }
  >();
  const apps = new Map<string, number>();
  for (const entry of recent) {
    const daily = totals.get(entry.date) ?? { date: entry.date, total: 0, social: 0, learning: 0 };
    daily.total += entry.minutes;
    if (entry.category === 'Social media') daily.social += entry.minutes;
    if (entry.category === 'Education') daily.learning += entry.minutes;
    totals.set(entry.date, daily);
    apps.set(entry.name, (apps.get(entry.name) ?? 0) + entry.minutes);
  }
  const ranked = [...apps].sort((left, right) => right[1] - left[1]);
  const record = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (
      !trimmed ||
      date > today ||
      !date ||
      !Number.isInteger(Number(minutes)) ||
      Number(minutes) < 1 ||
      Number(minutes) > 1440
    )
      return;
    const match = entries.find(
      (entry) => entry.date === date && entry.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const id = match?.id ?? crypto.randomUUID();
    try {
      await store.save({
        ...store.value,
        apps: [
          ...entries.filter((entry) => entry.id !== id),
          { id, name: trimmed, date, category, minutes: Number(minutes) },
        ]
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 90),
      });
      setName('');
      setMinutes('');
      setNotice('App usage saved.');
    } catch {
      /* Display the request error alongside the form. */
    }
  };
  return (
    <section className="panel stack">
      <h2>My app usage log</h2>
      <p>
        Enter times from your device’s screen-time report or your own estimate. Use the same app and
        date to correct an entry.
      </p>
      <form className="stack" onSubmit={(event) => void record(event)}>
        <div className="workspace-group">
          <label className="field">
            App name
            <input
              maxLength={60}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            Date
            <input
              type="date"
              required
              max={today}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="field">
            Category
            <select
              aria-label="Category"
              value={category}
              onChange={(event) => setCategory(event.target.value as AppEntry['category'])}
            >
              {appCategories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="field">
            App minutes
            <input
              type="number"
              required
              min={1}
              max={1440}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" className="btn-primary self-start" disabled={store.pending}>
          Save app usage
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {store.error && <p role="alert">{accountError(store.error)}</p>}
      {ranked.length > 0 && (
        <div className="stack">
          <h3>Most-used apps this week</h3>
          <ol className="genz-mini-schedule">
            {ranked.slice(0, 5).map(([app, time]) => (
              <li key={app}>
                <strong>{app}</strong> · {time} min
              </li>
            ))}
          </ol>
          <p>Try one intentional break before your next session on {ranked[0]?.[0]}.</p>
        </div>
      )}
      <MetricChart
        title="My app minutes this week"
        description="Manual entries only."
        data={[...totals.values()].sort((a, b) => a.date.localeCompare(b.date))}
        sample={false}
        series={[
          { key: 'total', label: 'Total minutes' },
          { key: 'social', label: 'Social media', color: '#9166a4' },
          { key: 'learning', label: 'Education', color: '#427760' },
        ]}
      />
    </section>
  );
}

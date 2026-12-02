import { useState } from 'react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import { useProfile } from '@/store/onboarding-preview.store';
import { emptyPlan, getScheduleStatus, localDayKey, planSchema } from './timetable';

import { baseBrowsing, browsingSchema } from './browsing';

export function BrowsingPlan() {
  const reduction = useProfile((state) => state.profile.reduction);
  const store = useWorkspace('browsing', browsingSchema, { ...baseBrowsing, target: reduction });
  const timetable = useWorkspace('timetable', planSchema, emptyPlan).value;
  const date = new Date();
  const key = localDayKey(date);
  const used = store.value.estimates[key];
  const next = getScheduleStatus(timetable, date).browsing;
  const [draft, setDraft] = useState<{ used: number; target: number }>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const update = (patch: Partial<{ used: number; target: number }>) => {
    setNotice('');
    setDraft({ used: used ?? 0, target: store.value.target, ...draft, ...patch });
  };
  const save = async (nextValue: typeof baseBrowsing, message: string) => {
    setNotice('');
    const valid = browsingSchema.safeParse(nextValue);
    if (!valid.success) {
      setError('Enter a number from 0 to 1,440 minutes.');
      return;
    }
    setError('');
    try {
      await store.save(valid.data);
      setDraft(undefined);
      setNotice(message);
    } catch (err) {
      setError(accountError(err));
    }
  };
  const lastWeek = Object.entries(store.value.estimates).filter(([label]) => {
    const weekAgo = new Date(date);
    weekAgo.setDate(date.getDate() - 6);
    return label >= localDayKey(weekAgo) && label <= key;
  });
  return (
    <section className="panel stack" aria-labelledby="browse-plan-heading">
      <div className="workspace-title">
        <h2 id="browse-plan-heading">My recreational browsing</h2>
        <p>Record your own estimate. Automatic tracking needs a connected browser extension.</p>
      </div>
      <div className="workspace-group">
        <p>
          Daily target <strong>{store.value.target} min</strong>
        </p>
        <p>
          Today’s estimate <strong>{used === undefined ? 'No entry' : used + ' min'}</strong>
        </p>
        <p>
          Estimated time remaining{' '}
          <strong>
            {used === undefined
              ? 'Add an estimate'
              : Math.max(0, store.value.target - used) + ' min'}
          </strong>
        </p>
        <p>
          7-day total{' '}
          <strong>
            {lastWeek.length
              ? lastWeek.reduce((sum, [, value]) => sum + value, 0) + ' min'
              : 'No entries'}
          </strong>
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!draft) return;
          const retained = Object.fromEntries(
            Object.entries(store.value.estimates)
              .sort(([left], [right]) => right.localeCompare(left))
              .slice(0, 89),
          );
          void save(
            { ...store.value, target: draft.target, estimates: { ...retained, [key]: draft.used } },
            'Browsing estimate saved.',
          );
        }}
      >
        <div className="workspace-group">
          <label className="field">
            Minutes used today
            <input
              type="number"
              required
              min="0"
              max="1440"
              value={draft?.used ?? used ?? ''}
              onChange={(e) => update({ used: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            Target minutes per day
            <input
              type="number"
              required
              min="0"
              max="1440"
              value={draft?.target ?? store.value.target}
              onChange={(e) => update({ target: Number(e.target.value) })}
            />
          </label>
        </div>
        <button type="submit" className="btn-primary self-start" disabled={store.pending || !draft}>
          Save estimate and target
        </button>
      </form>
      <div className="inset stack">
        <p>
          {next
            ? 'Today’s next planned browsing period is ' + next.start + ' to ' + next.end + '.'
            : 'There is no upcoming browsing period today.'}
        </p>
        {next && (
          <div className="workspace-actions">
            <button
              className="btn-secondary"
              type="button"
              disabled={store.pending}
              aria-pressed={store.value.recommendation === 'accepted'}
              onClick={() =>
                void save(
                  { ...store.value, recommendation: 'accepted' },
                  'Browsing preference accepted.',
                )
              }
            >
              Accept suggestion
            </button>
            <button
              className="btn-secondary"
              type="button"
              disabled={store.pending}
              aria-pressed={store.value.recommendation === 'declined'}
              onClick={() =>
                void save(
                  { ...store.value, recommendation: 'declined' },
                  'Suggestion declined. You can revise it in your timetable.',
                )
              }
            >
              Decline suggestion
            </button>
          </div>
        )}
        <Link to="/dashboard/timetable">Review or edit my timetable</Link>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

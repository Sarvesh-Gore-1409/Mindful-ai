import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { careerPaths } from '@/features/career/paths';
import { useGenZ, useGenZWorkspace } from '@/features/genz/useGenZWorkspace';
import { CalendarDays, Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { accountError } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import {
  emptyPlan,
  generatePlan,
  getScheduleStatus,
  localDayKey,
  orderActivities,
  planSchema,
  settingsSchema,
  validateWeek,
  weekdays,
  type Activity,
  type Plan,
  type Settings,
} from '@/features/workspace/timetable';
import { useProfile } from '@/store/onboarding-preview.store';

export function TimetablePage() {
  const store = useWorkspace('timetable', planSchema, emptyPlan);
  const profile = useProfile((state) => state.profile);
  const genZ = useGenZ();
  const { journey } = useGenZWorkspace();
  const [params] = useSearchParams();
  const hasApproved = store.present;
  const selected = careerPaths.find(({ id }) => id === profile.path);
  const suggestSettings = genZ && journey.step >= 5 ? journey.settings : undefined;
  const selectedLearning = selected ? 'Practice ' + selected.title : undefined;
  const [proposal] = useState(() => {
    if (!genZ || params.get('proposal') !== '1') return undefined;
    const base = hasApproved ? store.value.settings : (suggestSettings ?? emptyPlan.settings);
    try {
      return generatePlan({ ...base, learningLabel: selectedLearning ?? base.learningLabel });
    } catch {
      return undefined;
    }
  });
  const [settingsEdits, setSettings] = useState<Settings | undefined>(proposal?.plan.settings);
  const [draft, setDraft] = useState<Plan | undefined>(proposal?.plan);
  const clock = getScheduleStatus(store.value);
  const [day, setDay] = useState(genZ ? clock.day : 0);
  const [weekView, setWeekView] = useState(false);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<string[]>(proposal?.omitted ?? []);
  const [notice, setNotice] = useState('');
  const settings =
    settingsEdits ??
    (hasApproved
      ? store.value.settings
      : (suggestSettings ?? {
          ...emptyPlan.settings,
          learning: profile.duration,
          recreation: profile.reduction,
          preferred: /morning/i.test(profile.hours)
            ? ('morning' as const)
            : /evening/i.test(profile.hours)
              ? ('evening' as const)
              : ('afternoon' as const),
        }));
  const current = draft ?? (hasApproved ? store.value : null);
  const rows = current?.week[day] ?? [];
  const activityDate = new Date();
  activityDate.setDate(activityDate.getDate() + day - ((activityDate.getDay() + 6) % 7));
  const activityKey = (row: Activity) =>
    [localDayKey(activityDate), row.start, row.end, row.kind].join('|');
  const updateActivity = async (row: Activity, mark: 'completed' | 'skipped' | null) => {
    const key = activityKey(row);
    const log = { ...store.value.activityLog };
    if (mark) log[key] = mark;
    else delete log[key];
    const retained = Object.fromEntries(
      Object.entries(log)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 300),
    );
    try {
      await store.save({ ...store.value, activityLog: retained });
      setNotice(mark ? 'Activity marked ' + mark + '.' : 'Completion cleared.');
    } catch {
      /* Keep existing completion and show the save error. */
    }
  };
  const update = (next: Partial<Settings>) => setSettings({ ...settings, ...next });
  const edit = (index: number, change: Partial<Settings['commitments'][number]>) =>
    update({
      commitments: settings.commitments.map((item, i) =>
        i === index ? { ...item, ...change } : item,
      ),
    });
  const editRow = (index: number, change: Partial<Activity> | null) => {
    if (!current) return;
    setDraft({
      ...current,
      week: current.week.map((items, i) =>
        i !== day
          ? items
          : change
            ? items.map((item, j) => (j === index ? { ...item, ...change } : item))
            : items.filter((_, j) => j !== index),
      ),
    });
    setNotice('');
  };
  const generate = () => {
    setNotice('');
    const parsed = settingsSchema.safeParse(settings);
    if (!parsed.success) {
      setError('Check each commitment, its times, and the selected days.');
      return;
    }
    try {
      const generated = generatePlan({
        ...parsed.data,
        learningLabel: genZ ? (selectedLearning ?? parsed.data.learningLabel) : undefined,
      });
      setDraft(generated.plan);
      setNotes(generated.omitted);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not arrange this plan.');
    }
  };
  const approve = async () => {
    if (!draft) return;
    const problem = validateWeek(draft.week, draft.settings.wake, draft.settings.sleep);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const ordered = {
        ...draft,
        week: draft.week.map((items) =>
          orderActivities(items, draft.settings.wake, draft.settings.sleep),
        ),
        activityLog: store.value.activityLog,
      };
      await store.save(ordered);
      setDraft(undefined);
      setError('');
      setNotice('Weekly timetable approved.');
    } catch {
      /* Leave the draft open and display the server error. */
    }
  };
  return (
    <div className="stack">
      <header className="workspace-title">
        <p className="eyebrow">
          <CalendarDays size={16} aria-hidden="true" /> Weekly planner
        </p>
        <h1>
          Make a timetable <em>that fits.</em>
        </h1>
        <p>
          Enter your actual commitments. Review and approve a draft to make it your current plan.
        </p>
      </header>
      <section className="panel stack">
        <h2>Your typical day</h2>
        <div className="workspace-group">
          <label className="field">
            Wake-up time
            <input
              type="time"
              value={settings.wake}
              onChange={(e) => update({ wake: e.target.value })}
            />
          </label>
          <label className="field">
            Bedtime
            <input
              type="time"
              value={settings.sleep}
              onChange={(e) => update({ sleep: e.target.value })}
            />
          </label>
          <label className="field">
            Learning minutes
            <input
              type="number"
              min="0"
              max="240"
              value={settings.learning}
              onChange={(e) => update({ learning: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            Recreational browsing minutes
            <input
              type="number"
              min="0"
              max="240"
              value={settings.recreation}
              onChange={(e) => update({ recreation: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            Commute each way (minutes)
            <input
              type="number"
              min="0"
              max="180"
              value={settings.commute}
              onChange={(e) => update({ commute: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            Preferred learning time
            <select
              value={settings.preferred}
              onChange={(e) => update({ preferred: e.target.value as Settings['preferred'] })}
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </label>
        </div>
        <h3>Fixed commitments</h3>
        <p>
          Include work, classes, homework, meals, exercise, or weekend responsibilities on the days
          they occur. For overnight activities, select the day your waking hours begin.
        </p>
        {settings.commitments.map((item, index) => (
          <fieldset className="inset stack" key={index}>
            <legend>Commitment {index + 1}</legend>
            <div className="workspace-group">
              <label className="field">
                Activity
                <input
                  value={item.label}
                  maxLength={90}
                  onChange={(e) => edit(index, { label: e.target.value })}
                />
              </label>
              <label className="field">
                Start
                <input
                  type="time"
                  value={item.start}
                  onChange={(e) => edit(index, { start: e.target.value })}
                />
              </label>
              <label className="field">
                End
                <input
                  type="time"
                  value={item.end}
                  onChange={(e) => edit(index, { end: e.target.value })}
                />
              </label>
            </div>
            <div className="workspace-actions">
              {weekdays.map((name, i) => (
                <button
                  type="button"
                  className="landing-chip"
                  key={name}
                  aria-pressed={item.days.includes(i)}
                  onClick={() =>
                    edit(index, {
                      days: item.days.includes(i)
                        ? item.days.filter((value) => value !== i)
                        : [...item.days, i],
                    })
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              className="btn-secondary self-start"
              type="button"
              onClick={() =>
                update({ commitments: settings.commitments.filter((_, i) => i !== index) })
              }
            >
              <Trash2 size={15} aria-hidden="true" /> Remove commitment
            </button>
          </fieldset>
        ))}
        <div className="workspace-actions">
          <button
            className="btn-secondary"
            type="button"
            disabled={settings.commitments.length >= 14}
            onClick={() =>
              update({
                commitments: [
                  ...settings.commitments,
                  { label: '', start: '09:00', end: '12:00', days: [0, 1, 2, 3, 4] },
                ],
              })
            }
          >
            <Plus size={17} aria-hidden="true" /> Add commitment
          </button>
          <button className="btn-primary" type="button" onClick={generate}>
            <RefreshCw size={16} aria-hidden="true" />{' '}
            {current ? 'Regenerate draft' : 'Generate timetable'}
          </button>
          {genZ && (
            <Link to="/dashboard/assistant?topic=adjust%20my%20timetable">
              Ask Mira to adjust the plan
            </Link>
          )}
        </div>
        {(error || store.error) && (
          <p role="alert" className="auth-error">
            {error || accountError(store.error)}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
      </section>
      {current && (
        <section className="panel stack">
          <h2>{draft ? 'Review draft' : 'Approved timetable'}</h2>
          {draft && hasApproved && (
            <p>Your approved timetable stays in use until you approve this draft.</p>
          )}
          {genZ && (
            <div className="workspace-actions">
              <button
                type="button"
                className="landing-chip"
                aria-pressed={!weekView}
                onClick={() => setWeekView(false)}
              >
                Daily view
              </button>
              <button
                type="button"
                className="landing-chip"
                aria-pressed={weekView}
                onClick={() => setWeekView(true)}
              >
                Weekly view
              </button>
            </div>
          )}
          {genZ && !draft && clock.next && (
            <p className="genz-next">
              <strong>Up next</strong> {clock.next.start} · {clock.next.label}
            </p>
          )}
          {genZ && !draft && clock.current && (
            <p className="genz-next">
              <strong>In progress</strong> {clock.current.label}
            </p>
          )}
          {genZ && (
            <p>
              Rest window · {current.settings.sleep}–{current.settings.wake}
            </p>
          )}
          {weekView ? (
            <div className="genz-week">
              {current.week.map((items, index) => (
                <article key={weekdays[index]}>
                  <h3>{weekdays[index]}</h3>
                  <ul>
                    {items.map((row) => (
                      <li key={row.start}>
                        <time>{row.start}</time> {row.label}
                      </li>
                    ))}
                  </ul>
                  <button
                    className="genz-text-button"
                    type="button"
                    onClick={() => {
                      setDay(index);
                      setWeekView(false);
                    }}
                  >
                    View {weekdays[index]}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <>
              <div className="workspace-actions" aria-label="Day to view">
                {weekdays.map((name, index) => (
                  <button
                    type="button"
                    className="landing-chip"
                    key={name}
                    aria-pressed={day === index}
                    onClick={() => setDay(index)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="workspace-table">
                <table>
                  <caption className="sr-only">{weekdays[day]} schedule</caption>
                  <thead>
                    <tr>
                      <th scope="col">Start</th>
                      <th scope="col">End</th>
                      <th scope="col">Activity</th>
                      {draft && <th scope="col">Edit</th>}
                      {genZ && !draft && <th scope="col">Activity status</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => {
                      const editable = !!draft && (!genZ || row.kind !== 'commitment');
                      const mark = store.value.activityLog?.[activityKey(row)];
                      return (
                        <tr key={index}>
                          <td>
                            {editable ? (
                              <input
                                aria-label={'Start for row ' + (index + 1)}
                                type="time"
                                value={row.start}
                                onChange={(e) => editRow(index, { start: e.target.value })}
                              />
                            ) : (
                              row.start
                            )}
                          </td>
                          <td>
                            {editable ? (
                              <input
                                aria-label={'End for row ' + (index + 1)}
                                type="time"
                                value={row.end}
                                onChange={(e) => editRow(index, { end: e.target.value })}
                              />
                            ) : (
                              row.end
                            )}
                          </td>
                          <td>
                            {editable ? (
                              <input
                                aria-label={'Activity for row ' + (index + 1)}
                                value={row.label}
                                maxLength={90}
                                onChange={(e) => editRow(index, { label: e.target.value })}
                              />
                            ) : (
                              <>
                                {row.label}
                                {genZ && (
                                  <span className="genz-kind" data-kind={row.kind}>
                                    {row.kind}
                                  </span>
                                )}
                              </>
                            )}
                          </td>
                          {draft && (
                            <td>
                              {editable ? (
                                <button
                                  className="btn-secondary"
                                  type="button"
                                  aria-label={'Remove activity ' + (index + 1)}
                                  onClick={() => editRow(index, null)}
                                >
                                  <Trash2 size={15} aria-hidden="true" />
                                </button>
                              ) : (
                                <small>Fixed commitment</small>
                              )}
                            </td>
                          )}
                          {genZ && !draft && (
                            <td>
                              <select
                                aria-label={'Status of ' + row.label}
                                value={mark ?? ''}
                                disabled={store.pending}
                                onChange={(e) =>
                                  void updateActivity(
                                    row,
                                    e.target.value === 'completed'
                                      ? 'completed'
                                      : e.target.value === 'skipped'
                                        ? 'skipped'
                                        : null,
                                  )
                                }
                              >
                                <option value="">Planned</option>
                                <option value="completed">Completed</option>
                                <option value="skipped">Skipped</option>
                              </select>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p>No activities scheduled for {weekdays[day]}.</p>}
            </>
          )}
          {draft ? (
            <div className="workspace-actions">
              <button
                className="btn-secondary"
                type="button"
                disabled={rows.length >= 55}
                onClick={() =>
                  setDraft({
                    ...draft,
                    week: draft.week.map((items, index) =>
                      index === day
                        ? [
                            ...items,
                            {
                              label: 'New activity',
                              start: draft.settings.wake,
                              end: draft.settings.sleep,
                              kind: 'routine',
                            },
                          ]
                        : items,
                    ),
                  })
                }
              >
                Add activity
              </button>
              <button
                className="btn-primary"
                type="button"
                disabled={store.pending}
                onClick={() => void approve()}
              >
                <Check size={17} aria-hidden="true" />{' '}
                {store.pending ? 'Saving…' : 'Approve timetable'}
              </button>
              <button
                className="btn-secondary"
                type="button"
                onClick={() => {
                  setDraft(undefined);
                  setNotes([]);
                  setError('');
                }}
              >
                Discard draft
              </button>
            </div>
          ) : (
            <button
              className="btn-secondary self-start"
              type="button"
              onClick={() => setDraft(store.value)}
            >
              Edit approved plan
            </button>
          )}
          {draft && notes.length > 0 && (
            <details>
              <summary>Activities that did not fit</summary>
              <ul>
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
    </div>
  );
}

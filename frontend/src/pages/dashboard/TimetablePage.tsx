import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { careerPaths } from '@/features/career/paths';
import { useGenZ, useGenZWorkspace } from '@/features/genz/useGenZWorkspace';
import { CalendarDays, Check, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { accountError, useAccountAccess } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import {
  emptyPlan,
  generatePlan,
  getScheduleStatus,
  localDayKey,
  orderActivities,
  planSchema,
  rescheduleLog,
  settingsSchema,
  validateWeek,
  weekdays,
  type Activity,
  type Plan,
  type Settings,
} from '@/features/workspace/timetable';
import {
  toPlan,
  useApproveBackendTimetable,
  useBackendTimetable,
  useGenerateBackendTimetable,
  useRegenerateBackendTimetable,
  useUpdateActivityStatus,
  type BackendTimetableResponse,
} from '@/features/workspace/timetable-api';
import { useProfile } from '@/store/onboarding-preview.store';

export function TimetablePage() {
  const { account } = useAccountAccess();
  const signedIn = Boolean(account.data);
  const store = useWorkspace('timetable', planSchema, emptyPlan);
  const backend = useBackendTimetable();
  const generateBackend = useGenerateBackendTimetable();
  const regenerateBackend = useRegenerateBackendTimetable();
  const approveBackend = useApproveBackendTimetable();
  const statusMutation = useUpdateActivityStatus();
  const profile = useProfile((state) => state.profile);
  const genZ = useGenZ();
  const { journey } = useGenZWorkspace();
  const [params] = useSearchParams();
  const savedPlan = signedIn && backend.data?.approved ? toPlan(backend.data) : store.value;
  const hasApproved = signedIn ? Boolean(backend.data?.approved || store.present) : store.present;
  const selected = careerPaths.find(({ id }) => id === profile.path);
  const suggestSettings = genZ && journey.step >= 5 ? journey.settings : undefined;
  const selectedLearning = selected ? 'Practice ' + selected.title : undefined;
  const [proposal] = useState(() => {
    if (!genZ || params.get('proposal') !== '1') return undefined;
    const base = hasApproved ? savedPlan.settings : (suggestSettings ?? emptyPlan.settings);
    try {
      return generatePlan({ ...base, learningLabel: selectedLearning ?? base.learningLabel });
    } catch {
      return undefined;
    }
  });
  const [settingsEdits, setSettings] = useState<Settings | undefined>(proposal?.plan.settings);
  const [draft, setDraft] = useState<Plan | undefined>(proposal?.plan);
  const [backendDraft, setBackendDraft] = useState<BackendTimetableResponse | undefined>();
  const [useGemini, setUseGemini] = useState(false);
  const clock = getScheduleStatus(savedPlan);
  const [day, setDay] = useState(() => {
    const choice = params.get('day');
    return genZ && choice && /^[0-6]$/.test(choice) ? Number(choice) : genZ ? clock.day : 0;
  });
  const [weekView, setWeekView] = useState(false);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<string[]>(proposal?.omitted ?? []);
  const [notice, setNotice] = useState('');
  const settings =
    settingsEdits ??
    (hasApproved
      ? savedPlan.settings
      : (backend.data?.settings
          ? toPlan(backend.data).settings
          : (suggestSettings ?? {
              ...emptyPlan.settings,
              learning: profile.duration,
              recreation: profile.reduction,
              preferred: /morning/i.test(profile.hours)
                ? ('morning' as const)
                : /evening/i.test(profile.hours)
                  ? ('evening' as const)
                  : ('afternoon' as const),
            })));
  const current = draft ?? (hasApproved ? savedPlan : null);
  const rows = current?.week[day] ?? [];
  const busy =
    store.pending ||
    generateBackend.isPending ||
    regenerateBackend.isPending ||
    approveBackend.isPending ||
    statusMutation.isPending;
  const activeGolden = backendDraft?.goldenRecommendation ?? backend.data?.goldenRecommendation;
  const activityDate = new Date();
  activityDate.setDate(activityDate.getDate() + day - ((activityDate.getDay() + 6) % 7));
  const activityKey = (row: Activity) =>
    [localDayKey(activityDate), row.start, row.end, row.kind].join('|');
  const updateActivity = async (
    row: Activity,
    rowIndex: number,
    mark: 'completed' | 'skipped' | null,
  ) => {
    const dayKey = localDayKey(activityDate);
    if (signedIn && backend.data?.approved) {
      const backendRow = backend.data.week[day]?.[rowIndex];
      const targetId = backendRow?.activityId || backendRow?.slotKey || `d${day}-i${rowIndex}`;
      try {
        await statusMutation.mutateAsync({
          activityId: targetId,
          status: mark ?? 'scheduled',
          date: dayKey,
        });
        setError('');
        setNotice(mark ? 'Activity marked ' + mark + '.' : 'Completion cleared.');
        return;
      } catch (e) {
        setError(accountError(e));
        return;
      }
    }
    const key = activityKey(row);
    const log = { ...savedPlan.activityLog };
    if (mark) log[key] = mark;
    else delete log[key];
    const retained = Object.fromEntries(
      Object.entries(log)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 300),
    );
    try {
      await store.save({ ...savedPlan, activityLog: retained });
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
  const generate = async () => {
    setNotice('');
    const parsed = settingsSchema.safeParse(settings);
    if (!parsed.success) {
      setError('Check each commitment, its times, and the selected days.');
      return;
    }
    if (signedIn) {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const backendSettings = { ...parsed.data, timeZone };
      try {
        const response = hasApproved
          ? await regenerateBackend.mutateAsync({
              settings: backendSettings,
              preferred: parsed.data.preferred,
              learning: parsed.data.learning,
              recreation: parsed.data.recreation,
              preserveCompleted: true,
              useGemini,
            })
          : await generateBackend.mutateAsync({
              settings: backendSettings,
              preferred: parsed.data.preferred,
              preserveCompleted: true,
              useGemini,
            });
        setBackendDraft(response);
        setDraft(toPlan(response));
        setNotes(
          response.warnings.map(
            (w) =>
              `${weekdays[w.day]} · ${w.category}: ${w.scheduled} of ${w.requested} min fit` +
              (w.reason ? ` (${w.reason})` : ''),
          ),
        );
        setError('');
        if (response.explanation) setNotice(response.explanation);
      } catch (e) {
        setError(accountError(e));
      }
      return;
    }
    try {
      const generated = generatePlan({
        ...parsed.data,
        learningLabel: genZ ? (selectedLearning ?? parsed.data.learningLabel) : undefined,
      });
      setBackendDraft(undefined);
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
    const ordered = {
      ...draft,
      week: draft.week.map((items) =>
        orderActivities(items, draft.settings.wake, draft.settings.sleep),
      ),
      activityLog: savedPlan.activityLog,
      reschedules: rescheduleLog(savedPlan, draft),
    };
    if (signedIn) {
      try {
        await approveBackend.mutateAsync({
          confirmed: true,
          settings: {
            ...ordered.settings,
            timeZone: ordered.settings.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          },
          week: ordered.week,
          activityLog: ordered.activityLog,
          reschedules: ordered.reschedules,
          trackReschedule: hasApproved,
        });
        setDraft(undefined);
        setBackendDraft(undefined);
        setError('');
        setNotice('Weekly timetable approved.');
      } catch (e) {
        setError(accountError(e));
      }
      return;
    }
    try {
      await store.save(ordered);
      setDraft(undefined);
      setBackendDraft(undefined);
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
          <button className="btn-primary" type="button" disabled={busy} onClick={() => void generate()}>
            <RefreshCw size={16} aria-hidden="true" />{' '}
            {current ? 'Regenerate draft' : 'Generate timetable'}
          </button>
          {signedIn && (
            <label>
              <input
                type="checkbox"
                checked={useGemini}
                onChange={(e) => setUseGemini(e.target.checked)}
              />{' '}
              Use Gemini scheduling insight
            </label>
          )}
          {genZ && (
            <Link to="/dashboard/assistant?topic=adjust%20my%20timetable">
              Ask Mochi to adjust the plan
            </Link>
          )}
        </div>
        {signedIn && backend.isError && !hasApproved && (
          <div role="alert" className="auth-error">
            {accountError(backend.error)}{' '}
            <button type="button" className="btn-secondary" onClick={() => void backend.refetch()}>
              Retry
            </button>
          </div>
        )}
        {(error || store.error) && (
          <p role="alert" className="auth-error">
            {error || accountError(store.error)}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
      </section>
      {activeGolden && (
        <section className="panel stack" aria-label="Golden Study Block recommendation">
          <h3>
            <Sparkles size={17} aria-hidden="true" /> Golden Study Block · {activeGolden.conceptTitle}
          </h3>
          <p>
            {activeGolden.reason}{' '}
            ({activeGolden.recommendedMinutes} min · {activeGolden.preferredPeriod})
          </p>
          {activeGolden.resources[0] && (
            <p>
              Recommended resource:{' '}
              <a href={activeGolden.resources[0].url} target="_blank" rel="noreferrer">
                {activeGolden.resources[0].title}
              </a>{' '}
              ({activeGolden.resources[0].provider})
            </p>
          )}
        </section>
      )}
      {current && (
        <section className="panel stack">
          <h2>{draft ? 'Review draft' : 'Approved timetable'}</h2>
          {draft && hasApproved && (
            <p>Your approved timetable stays in use until you approve this draft.</p>
          )}
          {signedIn && (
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
                        {row.learningConcept && <> · {row.learningConcept.title}</>}
                        {row.resource && <> · <a href={row.resource.url}>{row.resource.title}</a></>}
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
                      {(genZ || signedIn) && !draft && <th scope="col">Activity status</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => {
                      const editable = !!draft && (!genZ || row.kind !== 'commitment');
                      const mark = savedPlan.activityLog?.[activityKey(row)];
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
                                {row.learningConcept && <> · {row.learningConcept.title}</>}
                                {row.resource && <> · <a href={row.resource.url}>{row.resource.title}</a></>}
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
                          {(genZ || signedIn) && !draft && (
                            <td>
                              <select
                                aria-label={'Status of ' + row.label}
                                value={mark ?? ''}
                                disabled={busy}
                                onChange={(e) =>
                                  void updateActivity(
                                    row,
                                    index,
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
                disabled={busy}
                onClick={() => void approve()}
              >
                <Check size={17} aria-hidden="true" />{' '}
                {busy ? 'Saving…' : 'Approve timetable'}
              </button>
              <button
                className="btn-secondary"
                type="button"
                onClick={() => {
                  setDraft(undefined);
                  setBackendDraft(undefined);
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
              onClick={() => setDraft(savedPlan)}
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

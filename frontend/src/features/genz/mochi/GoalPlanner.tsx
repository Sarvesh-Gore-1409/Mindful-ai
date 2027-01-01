import { lazy, Suspense, useEffect, useRef, useState, useTransition } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, Sparkles, Sun } from 'lucide-react';
import { accountError, useAccountAccess } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  initialRoutine,
  activeQuestions,
  recordRoutineAnswer,
  routineAnswersSchema,
  routineIssue,
  routineSchema,
  withRoutineDefaults,
  describeAnswer,
  questionLabels,
  type RoutineKey,
} from '@/features/workspace/goalRoutine';
import {
  categoryName,
  editScheduledActivity,
  generateGoalPlan,
  type GoalDraft,
} from '@/features/workspace/goalScheduler';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import {
  emptyPlan,
  localDayKey,
  planSchema,
  rescheduleLog,
  validateWeek,
  weekdays,
  type Activity,
  type Plan,
} from '@/features/workspace/timetable';
import {
  toPlan,
  useApproveBackendTimetable,
  useGenerateBackendTimetable,
  useRegenerateBackendTimetable,
  type BackendTimetableResponse,
} from '@/features/workspace/timetable-api';
import { useGenZWorkspace } from '../useGenZWorkspace';
import { LearnerAvatar } from './Characters';
import { RoutineQuestion } from './RoutineQuestion';
import { RoutinePlanView } from './RoutinePlanView';
import { saveTimetableCsv } from '@/features/workspace/timetableExport';
import { useMochi } from './useMochi';
import { redactSensitive } from './conversation';
import './routine.css';

const LearningSession = lazy(() =>
  import('./LearningSession').then((module) => ({ default: module.LearningSession })),
);
const stages = [
  { label: 'Getting to know you', last: 'status' },
  { label: 'Understanding your routine', last: 'coaching' },
  { label: 'Planning your learning', last: 'period' },
  { label: 'Balancing digital habits', last: 'personal' },
  { label: 'Creating your timetable', last: 'weekend' },
] as const;

const toGoalDraft = (res: BackendTimetableResponse): GoalDraft => ({
  plan: toPlan(res),
  warnings: res.warnings.map((w) => ({
    day: w.day,
    category: (w.category === 'golden' ||
    w.category === 'study' ||
    w.category === 'recreation' ||
    w.category === 'game' ||
    w.category === 'personal'
      ? w.category
      : 'study') as GoalDraft['warnings'][number]['category'],
    requested: w.requested,
    scheduled: w.scheduled,
  })),
});

export function GoalPlanner({
  onCelebrate,
  send,
  initialInstruction,
}: {
  onCelebrate: () => void;
  send: (text: string) => void;
  initialInstruction?: string;
}) {
  const { account } = useAccountAccess();
  const signedIn = Boolean(account.data);
  const routine = useWorkspace('routine', routineSchema, initialRoutine);
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const generateBackend = useGenerateBackendTimetable();
  const regenerateBackend = useRegenerateBackendTimetable();
  const regenerateAsync = regenerateBackend.mutateAsync;
  const approveBackend = useApproveBackendTimetable();
  const { profile } = useGenZWorkspace();
  const avatar = useMochi().value.avatar;
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  }).value;
  const [edit, setEdit] = useState<RoutineKey>();
  const [last, setLast] = useState<{ field: RoutineKey; value: unknown }>();
  const [closed, setClosed] = useState(false);
  const [help, setHelp] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<GoalDraft>();
  const [backendMeta, setBackendMeta] = useState<Pick<BackendTimetableResponse, 'explanation' | 'aiSource' | 'goldenRecommendation'>>();
  const [useGemini, setUseGemini] = useState(false);
  const [approved, setApproved] = useState(false);
  const [showExisting, setShowExisting] = useState(false);
  const [preparing, prepare] = useTransition();
  const busy = useRef(false);
  const autoApplied = useRef<string | undefined>(undefined);
  const route = activeQuestions(routine.value.answers);
  const completed = route.filter((field) => routine.value.done.includes(field)).length;
  const next = route.find((field) => !routine.value.done.includes(field));
  const current = edit ?? next;
  const intro = routine.value.cursor === 'intro' && !edit;
  const name = (profile.previewName || 'friend').split(' ')[0] || 'friend';
  const answers = withRoutineDefaults(routine.value.answers, timetable.value.settings);
  const ideas = /game|animation/i.test(answers.interests)
    ? ['Game Developer', 'Content Creator', 'UI/UX Designer']
    : /math|science|data/i.test(answers.interests)
      ? ['AI/ML Engineer', 'Researcher', 'Engineer']
      : /art|draw|design|music/i.test(answers.interests)
        ? ['UI/UX Designer', 'Content Creator', 'Game Developer']
        : ['Software Developer', 'Researcher', 'Entrepreneur'];
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const recent = Object.entries(browsing.estimates).filter(
    ([day]) => day >= localDayKey(start) && day <= localDayKey(now),
  );
  const baseline = recent.length
    ? Math.round(recent.reduce((sum, [, value]) => sum + value, 0) / recent.length)
    : undefined;
  const draftFrom = (value = routine.value, instruction?: string) => {
    setError('');
    if (signedIn) {
      void (async () => {
        try {
          const payload = {
            routineAnswers: value.answers as Record<string, unknown>,
            settings: timetable.present ? timetable.value.settings : undefined,
            preserveCompleted: true,
            useGemini,
          };
          const res =
            instruction || timetable.present
              ? await regenerateAsync({ ...payload, instruction })
              : await generateBackend.mutateAsync(payload);
          setBackendMeta({
            explanation: res.explanation,
            aiSource: res.aiSource,
            goldenRecommendation: res.goldenRecommendation,
          });
          setDraft(toGoalDraft(res));
          setApproved(false);
          setShowExisting(false);
          onCelebrate();
        } catch (problem) {
          setDraft(undefined);
          setBackendMeta(undefined);
          setError(accountError(problem));
        }
      })();
      return;
    }
    prepare(() => {
      try {
        setBackendMeta(undefined);
        setDraft(generateGoalPlan(value, timetable.value));
        setApproved(false);
        onCelebrate();
      } catch (problem) {
        setDraft(undefined);
        setError(problem instanceof Error ? problem.message : 'Review your routine and try again.');
      }
    });
  };
  useEffect(() => {
    if (
      !signedIn ||
      !initialInstruction ||
      autoApplied.current === initialInstruction ||
      !/\b(move|shift|reschedul\w*|morning|afternoon|evening|min|minute|minutes|reduce|lighter|shorter|weekend|rest|golden)\b/i.test(
        initialInstruction,
      )
    ) {
      return;
    }
    autoApplied.current = initialInstruction;
    let cancelled = false;
    void (async () => {
      try {
        const res = await regenerateAsync({
          instruction: initialInstruction,
          routineAnswers: routine.value.answers as Record<string, unknown>,
          settings: timetable.present ? timetable.value.settings : undefined,
          preserveCompleted: true,
          useGemini,
        });
        if (cancelled) return;
        setBackendMeta({
          explanation: res.explanation,
          aiSource: res.aiSource,
          goldenRecommendation: res.goldenRecommendation,
        });
        setDraft(toGoalDraft(res));
        setApproved(false);
        setShowExisting(false);
        onCelebrate();
      } catch (problem) {
        if (!cancelled) {
          setDraft(undefined);
          setBackendMeta(undefined);
          setError(accountError(problem));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    signedIn,
    initialInstruction,
    regenerateAsync,
    routine.value.answers,
    timetable.present,
    timetable.value.settings,
    useGemini,
    onCelebrate,
  ]);
  const saveAnswer = async (field: RoutineKey, value: unknown) => {
    if (busy.current) return;
    const normalized =
      typeof value === 'string' && (field === 'goal' || field === 'interests')
        ? redactSensitive(value)
        : value;
    const parsed = routineAnswersSchema.safeParse({
      ...routine.value.answers,
      [field]: normalized,
    });
    if (!parsed.success) {
      setError('Check the duration, both times, and the selected days before continuing.');
      return;
    }
    const issue = routineIssue(parsed.data, field, timetable.value.settings.wake);
    if (issue) {
      setError(issue);
      return;
    }
    const updated = recordRoutineAnswer(routine.value, field, parsed.data[field]);
    busy.current = true;
    try {
      await routine.save(updated);
      setError('');
      setLast({ field, value: parsed.data[field] });
      setEdit(undefined);
      setDraft(undefined);
      setApproved(false);
      if (updated.cursor === 'preview') draftFrom(updated);
    } catch (problem) {
      setError(accountError(problem));
    } finally {
      busy.current = false;
    }
  };
  const savePlan = async () => {
    if (!draft || busy.current) return;
    const problem = validateWeek(
      draft.plan.week,
      draft.plan.settings.wake,
      draft.plan.settings.sleep,
    );
    if (problem) {
      setError(problem);
      return;
    }
    busy.current = true;
    try {
      if (signedIn) {
        await approveBackend.mutateAsync({
          confirmed: true,
          settings: draft.plan.settings,
          week: draft.plan.week,
          activityLog: timetable.value.activityLog,
          reschedules: rescheduleLog(timetable.value, draft.plan),
          routineAnswers: routine.value.answers as Record<string, unknown>,
          trackReschedule: timetable.present,
        });
      } else {
        await timetable.save({
          ...draft.plan,
          activityLog: timetable.value.activityLog,
          reschedules: rescheduleLog(timetable.value, draft.plan),
        });
      }
      setApproved(true);
      setError('');
      onCelebrate();
    } catch (problem) {
      setError(accountError(problem));
    } finally {
      busy.current = false;
    }
  };
  const editField = (field: RoutineKey) => {
    setEdit(field);
    setError('');
    setDraft(undefined);
    setApproved(false);
    setShowExisting(false);
  };
  const editRow = (day: number, row: number, patch: Partial<Activity>) => {
    if (!draft) return false;
    try {
      setDraft({ ...draft, plan: editScheduledActivity(draft.plan, day, row, patch) });
      setError('');
      return true;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Check the activity times.');
      return false;
    }
  };
  const renderLearning = (plan: Plan) => (
    <Suspense fallback={<p role="status">Loading learning ideas…</p>}>
      <LearningSession
        plan={plan}
        send={send}
        approved={showExisting || approved}
        pinDraft={
          draft && !approved && !showExisting
            ? (id) =>
                setDraft({
                  ...draft,
                  plan: { ...draft.plan, settings: { ...draft.plan.settings, learningVideo: id } },
                })
            : undefined
        }
      />
    </Suspense>
  );

  return (
    <section className="mochi-card routine-planner" aria-label="Goal-oriented timetable">
      <h3>
        <CalendarDays size={18} aria-hidden="true" /> Plan your week
      </h3>
      {closed ? (
        <>
          <p>Your answers are saved. Drop back in whenever you’re ready.</p>
          <button type="button" onClick={() => setClosed(false)}>
            Resume my routine
          </button>
        </>
      ) : showExisting && timetable.present ? (
        <>
          <h4>My approved timetable</h4>
          <RoutinePlanView plan={timetable.value} />
          {renderLearning(timetable.value)}
          <Link to="/dashboard/timetable">Open the weekly planner</Link>
          <button type="button" onClick={() => setShowExisting(false)}>
            Return to routine setup
          </button>
        </>
      ) : intro && !draft ? (
        <>
          <p>
            I’ll ask about your routine and goals, then show a draft with time for studies, skill
            practice, entertainment and rest.
          </p>
          <div className="mochi-card-actions">
            <button
              type="button"
              disabled={routine.pending}
              onClick={() =>
                void routine
                  .save({
                    ...routine.value,
                    cursor: 'goal',
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  })
                  .catch((problem: unknown) => setError(accountError(problem)))
              }
            >
              Let’s set it up
            </button>
            <button type="button" onClick={() => setHelp(!help)} aria-expanded={help}>
              Tell me more
            </button>
            {timetable.present && (
              <button type="button" onClick={() => setShowExisting(true)}>
                Use my existing timetable
              </button>
            )}
            <button type="button" onClick={() => setClosed(true)}>
              Maybe later
            </button>
          </div>
          {help && (
            <p>
              We’ll protect your commitments and sleep first. You’ll get to adjust the draft before
              anything changes on the dashboard.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="routine-progress">
            <label>
              Routine progress <progress value={completed} max={route.length} />
            </label>
            <small>
              {completed} of {route.length} currently applicable answers
            </small>
            <ul aria-label="Setup stages">
              {stages.map(({ label, last: finish }, index) => {
                const previous = index ? route.indexOf(stages[index - 1]!.last) + 1 : 0;
                const end = index === stages.length - 1 ? route.length : route.indexOf(finish) + 1;
                const done = route
                  .slice(previous, end)
                  .every((key) => routine.value.done.includes(key));
                return (
                  <li key={label} data-done={done}>
                    {done && <Check size={13} aria-label="Complete" />} {label}
                  </li>
                );
              })}
            </ul>
          </div>
          {last && current && (
            <div className="routine-answer mochi-row" data-role="user">
              <LearnerAvatar variant={avatar} wave />
              <div className="mochi-bubble">
                <strong className="mochi-sender">You</strong>
                {describeAnswer(last.field, last.value)}
              </div>
            </div>
          )}
          {current && !draft ? (
            <>
              {last && (
                <p>
                  {current === 'wake'
                    ? 'Let’s start with your morning.'
                    : current === 'career'
                      ? 'We’ve covered your routine. Let’s make time for your goals.'
                      : 'Thanks, I’ve saved that.'}
                </p>
              )}
              {current === 'wake' && <Sun className="routine-sun" size={22} aria-hidden="true" />}
              {current === 'level' && !answers.goal && answers.interests && (
                <details className="routine-window">
                  <summary>Explore a few directions based on your interests</summary>
                  <div className="mochi-card-actions">
                    {ideas.map((idea) => (
                      <button
                        type="button"
                        key={idea}
                        disabled={routine.pending}
                        onClick={() => void saveAnswer('goal', idea)}
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </details>
              )}
              <RoutineQuestion
                key={current}
                field={current}
                answers={answers}
                suggestedGoal={profile.target}
                baseline={baseline}
                pending={routine.pending}
                back={() => {
                  const previous = route[route.indexOf(current) - 1];
                  if (previous) setEdit(previous);
                  else setClosed(true);
                }}
                answer={(value) => void saveAnswer(current, value)}
              />
            </>
          ) : preparing ? (
            <p role="status">
              <CalendarDays size={17} aria-hidden="true" /> Checking commitments and available time…
            </p>
          ) : draft ? (
            <>
              <h4>
                {approved ? 'Timetable saved to your dashboard' : 'Your personalized timetable'}
              </h4>
              <p>
                {approved
                  ? 'Your updated blocks are available in the dashboard.'
                  : backendMeta?.explanation ||
                    'I checked your fixed commitments, awake hours and overlapping activities.'}
              </p>
              {signedIn && !approved && (
                <label>
                  <input
                    type="checkbox"
                    checked={useGemini}
                    onChange={(event) => setUseGemini(event.target.checked)}
                  />{' '}
                  Use Gemini scheduling suggestion on next regenerate
                </label>
              )}
              <RoutinePlanView plan={draft.plan} editing={approved ? undefined : editRow} />
              {draft.warnings.length > 0 && (
                <details className="routine-window" open>
                  <summary>Requested activities that need more time</summary>
                  <ul>
                    {draft.warnings.map((note) => (
                      <li key={note.day + ':' + note.category}>
                        {weekdays[note.day]} · {categoryName(note.category)} · {note.scheduled} of{' '}
                        {note.requested} min fit
                      </li>
                    ))}
                  </ul>
                  <div className="mochi-card-actions">
                    <button type="button" onClick={() => editField('career')}>
                      Shorten learning time
                    </button>
                    <button type="button" onClick={() => editField('weekend')}>
                      Adjust weekend learning
                    </button>
                    <button type="button" onClick={() => editField('browsing')}>
                      Adjust scrolling time
                    </button>
                  </div>
                </details>
              )}
              <div className="mochi-card-actions">
                {!approved &&
                  (timetable.present ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <button type="button" disabled={timetable.pending}>
                          Save timetable to dashboard
                        </button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Replace your approved timetable?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Your fixed commitments and activity history are carried forward.
                            Flexible blocks will use the times in this draft.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep current timetable</AlertDialogCancel>
                          <AlertDialogAction onClick={() => void savePlan()}>
                            Replace timetable
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <button
                      type="button"
                      disabled={timetable.pending}
                      onClick={() => void savePlan()}
                    >
                      Save timetable to dashboard
                    </button>
                  ))}
                <button type="button" onClick={() => editField('goal')}>
                  Change learning goal
                </button>
                <button type="button" onClick={() => editField('browsing')}>
                  Adjust scrolling time
                </button>
                <button type="button" onClick={() => draftFrom()}>
                  Regenerate timetable
                </button>
                <button type="button" onClick={() => saveTimetableCsv(draft.plan)}>
                  Download timetable CSV
                </button>
                <Link to="/dashboard/timetable">Open weekly planner</Link>
              </div>
              {renderLearning(draft.plan)}
            </>
          ) : (
            <>
              <p>{name}, your answers are ready. Review them or generate a draft.</p>
              <button type="button" onClick={() => draftFrom()}>
                <Sparkles size={16} aria-hidden="true" /> Generate timetable
              </button>
              {error && (
                <div className="mochi-card-actions">
                  <button type="button" onClick={() => editField('commitments')}>
                    Edit commitments
                  </button>
                  {route.includes('sessions') && (
                    <button type="button" onClick={() => editField('sessions')}>
                      Edit coaching
                    </button>
                  )}
                  <button type="button" onClick={() => editField('home')}>
                    Check home arrival
                  </button>
                  <Link to="/dashboard/timetable">Review schedule manually</Link>
                </div>
              )}
            </>
          )}
          {routine.value.done.length > 0 && (
            <details>
              <summary>Review and edit earlier answers</summary>
              <dl className="routine-answers">
                {route
                  .filter((key) => routine.value.done.includes(key))
                  .map((key) => (
                    <div key={key}>
                      <dt>{questionLabels[key]}</dt>
                      <dd>{describeAnswer(key, routine.value.answers[key])}</dd>
                      <button
                        type="button"
                        onClick={() => editField(key)}
                        aria-label={'Edit ' + questionLabels[key].toLowerCase()}
                      >
                        Edit
                      </button>
                    </div>
                  ))}
              </dl>
            </details>
          )}
          <div className="mochi-card-actions">
            <button type="button" onClick={() => setClosed(true)}>
              Pause setup
            </button>
            {timetable.present && !approved && (
              <button type="button" onClick={() => setShowExisting(true)}>
                Use my existing timetable
              </button>
            )}
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

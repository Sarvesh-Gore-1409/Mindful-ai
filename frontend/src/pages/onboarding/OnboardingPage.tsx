import { useState } from 'react';
import { accountError, useAccountAccess, useSaveWorkspace } from '@/features/auth/account-api';
import { useDemoAccess } from '@/features/auth/dashboard-access';
import { rawRecord } from '@/features/auth/workspace-sync';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BriefcaseBusiness, GraduationCap } from 'lucide-react';
import { GoalQuiz } from '@/features/goal-discovery/GoalQuiz';
import { recommend } from '@/features/career/paths';
import {
  activities,
  experiences,
  useProfile,
  type Cohort,
  type Duration,
} from '@/store/onboarding-preview.store';

import { useWellness } from '@/store/wellness-preview.store';

const stages = ['Welcome', 'Experience', 'Career goals', 'Wellness goals', 'Review'];

export function OnboardingPage() {
  const profile = useProfile((state) => state.profile);
  const save = useProfile((state) => state.update);
  const { account } = useAccountAccess();
  const saveWorkspace = useSaveWorkspace();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [draft, setDraft] = useState(() => {
    const experience = params.get('experience');
    return experience === 'student' || experience === 'professional'
      ? { ...profile, cohort: experience as Cohort }
      : profile;
  });
  const [stage, setStage] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [direction, setDirection] = useState<'target' | 'discover' | ''>(
    profile.target ? 'target' : profile.interests.length ? 'discover' : '',
  );
  const [quizComplete, setQuizComplete] = useState(profile.interests.length > 0);
  const set = (patch: Partial<typeof draft>) => setDraft((value) => ({ ...value, ...patch }));
  const careerReady =
    direction === 'target'
      ? Boolean(draft.target.trim())
      : direction === 'discover' && quizComplete;
  const finish = async () => {
    const target = direction === 'target';
    const nextProfile = {
      ...draft,
      target: target ? draft.target.trim() : '',
      interests: target ? [] : draft.interests,
      work: target ? '' : draft.work,
      path: target ? '' : (recommend(draft.interests, draft.work)[0]?.id ?? ''),
    };
    setSaveError('');
    if (account.data) {
      try {
        await saveWorkspace.mutateAsync({
          section: 'profile',
          value: { ...rawRecord(account.data.workspace.profile), ...nextProfile },
        });
        if (draft.reduction !== profile.reduction) {
          const base = browsingSchema.safeParse(account.data.workspace.browsing).data ?? baseBrowsing;
          const detox = base.detox ?? {
            targets: [35, 30, 25] as [number, number, number],
            completed: [] as number[],
            paused: false,
          };
          const targets: [number, number, number] = [detox.targets[0], draft.reduction, detox.targets[2]];
          await saveWorkspace.mutateAsync({
            section: 'browsing',
            value: { ...base, detox: { ...detox, targets } },
          });
          useWellness.getState().setTarget(1, draft.reduction);
        }
        save(nextProfile);
        navigate('/dashboard');
      } catch (err) {
        setSaveError(accountError(err));
      }
      return;
    }
    save(nextProfile);
    if (draft.reduction !== profile.reduction) useWellness.getState().setTarget(1, draft.reduction);
    useDemoAccess.getState().enable();
    navigate('/dashboard');
  };

  return (
    <div className="wizard stack">
      <header className="feature-heading">
        <p className="eyebrow">
          Step {stage + 1} of {stages.length} · {stages[stage]}
        </p>
        <h1>Let's Personalize Your Mindful Journey.</h1>
        <progress max={stages.length} value={stage + 1} aria-label="Onboarding progress" />
      </header>
      <section className="panel stack">
        {stage === 0 && (
          <>
            <h2>Make MindfulStep fit your day</h2>
            <p>
              Choose an experience and set goals around your lifestyle, learning, and digital
              habits. Your answers stay in this browser tab for the demo.
            </p>
          </>
        )}
        {stage === 1 && (
          <fieldset className="stack">
            <legend>Choose your experience</legend>
            <p>Choose what fits your goals regardless of age. You can switch later in Settings.</p>
            <div className="card-grid">
              {(Object.keys(experiences) as Cohort[]).map((cohort) => {
                const Icon = cohort === 'student' ? GraduationCap : BriefcaseBusiness;
                return (
                  <label className="choice cohort-choice" key={cohort}>
                    <input
                      type="radio"
                      name="cohort"
                      checked={draft.cohort === cohort}
                      onChange={() => set({ cohort })}
                    />
                    <Icon aria-hidden="true" />
                    <strong>{experiences[cohort]}</strong>
                    <span>
                      {cohort === 'student'
                        ? 'Exam prep, subject focus, study schedules, milestones, skills, and career exploration.'
                        : 'Work-life boundaries, digital overload, projects, professional skills, career growth, and digital stress.'}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        {stage === 2 && (
          <>
            <fieldset className="stack">
              <legend>Do you have a clear career target?</legend>
              <label className="choice">
                <input
                  type="radio"
                  name="direction"
                  checked={direction === 'target'}
                  onChange={() => setDirection('target')}
                />{' '}
                Yes, I know what I want to achieve.
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="direction"
                  checked={direction === 'discover'}
                  onChange={() => setDirection('discover')}
                />{' '}
                Not yet, help me discover my direction.
              </label>
            </fieldset>
            {direction === 'target' && (
              <div className="form-grid">
                <label className="field">
                  Target career or profession
                  <input
                    value={draft.target}
                    onChange={(event) => set({ target: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Academic or professional goals
                  <textarea
                    value={draft.goals}
                    onChange={(event) => set({ goals: event.target.value })}
                  />
                </label>
                <label className="field">
                  Existing skills
                  <input
                    value={draft.skills}
                    onChange={(event) => set({ skills: event.target.value })}
                  />
                </label>
                <LearningDuration
                  value={draft.duration}
                  onChange={(duration) => set({ duration })}
                />
              </div>
            )}
            {direction === 'discover' &&
              (quizComplete ? (
                <div className="stack">
                  <p>
                    Suggested paths:{' '}
                    {recommend(draft.interests, draft.work)
                      .map((path) => path.title)
                      .join(', ')}
                    .
                  </p>
                  <button
                    className="btn-secondary self-start"
                    onClick={() => setQuizComplete(false)}
                  >
                    Retake quiz
                  </button>
                </div>
              ) : (
                <GoalQuiz
                  initial={draft}
                  onComplete={(answers) => {
                    set(answers);
                    setQuizComplete(true);
                  }}
                />
              ))}
          </>
        )}
        {stage === 3 && (
          <>
            <h2>Choose your wellness goals</h2>
            <p>These goals are voluntary and adjustable.</p>
            <div className="form-grid">
              <label className="field">
                Daily focus target (minutes)
                <input
                  type="number"
                  min="5"
                  max="480"
                  value={draft.focus}
                  onChange={(event) => set({ focus: Number(event.target.value) })}
                />
              </label>
              <label className="field">
                Preferred study or work hours
                <input
                  placeholder="e.g. 9 am to noon"
                  value={draft.hours}
                  onChange={(event) => set({ hours: event.target.value })}
                />
              </label>
              <label className="field">
                Daily recreational browsing goal (minutes)
                <input
                  type="number"
                  min="0"
                  max="240"
                  value={draft.reduction}
                  onChange={(event) => set({ reduction: Number(event.target.value) })}
                />
              </label>
              <label className="field">
                Preferred offline activity
                <select
                  value={draft.offline}
                  onChange={(event) => set({ offline: event.target.value })}
                >
                  <option value="">Any activity</option>
                  {activities.map((activity) => (
                    <option key={activity}>{activity}</option>
                  ))}
                </select>
              </label>
              <LearningDuration value={draft.duration} onChange={(duration) => set({ duration })} />
              <label className="choice">
                <input
                  type="checkbox"
                  checked={draft.reminders}
                  onChange={(event) => set({ reminders: event.target.checked })}
                />{' '}
                Prefer voluntary reminders
              </label>
            </div>
          </>
        )}
        {stage === 4 && (
          <>
            <h2>Review your plan</h2>
            <dl className="summary">
              <div>
                <dt>Experience</dt>
                <dd>{experiences[draft.cohort]}</dd>
              </div>
              <div>
                <dt>Career direction</dt>
                <dd>
                  {direction === 'target'
                    ? draft.target
                    : recommend(draft.interests, draft.work)
                        .map((path) => path.title)
                        .join(', ')}
                </dd>
              </div>
              <div>
                <dt>Focus and learning</dt>
                <dd>
                  {draft.focus} minutes focus · {draft.duration} minutes learning daily
                </dd>
              </div>
              <div>
                <dt>Preferred hours</dt>
                <dd>{draft.hours || 'Flexible'}</dd>
              </div>
              <div>
                <dt>Recreational browsing</dt>
                <dd>{draft.reduction} minutes daily</dd>
              </div>
              <div>
                <dt>Breaks and reminders</dt>
                <dd>
                  {draft.offline || 'Any activity'} ·{' '}
                  {draft.reminders ? 'Reminders preferred' : 'Reminders off'}
                </dd>
              </div>
            </dl>
          </>
        )}
        {saveError && <p role="alert">{saveError}</p>}
        <div className="action-row">
          {stage > 0 && (
            <button
              className="btn-secondary"
              disabled={saveWorkspace.isPending}
              onClick={() => setStage(stage - 1)}
            >
              Back
            </button>
          )}
          {stage < 4 ? (
            <button
              className="btn-primary"
              disabled={
                (stage === 2 && !careerReady) ||
                (stage === 3 &&
                  (draft.focus < 5 ||
                    draft.focus > 480 ||
                    draft.reduction < 0 ||
                    draft.reduction > 240))
              }
              onClick={() => setStage(stage + 1)}
            >
              {stage === 0 ? 'Get started' : 'Continue'}
            </button>
          ) : (
            <button
              className="btn-primary"
              disabled={saveWorkspace.isPending}
              onClick={() => void finish()}
            >
              {saveWorkspace.isPending ? 'Saving goals…' : 'Open my dashboard'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function LearningDuration({
  value,
  onChange,
}: {
  value: Duration;
  onChange: (value: Duration) => void;
}) {
  return (
    <label className="field">
      Daily learning duration
      <select value={value} onChange={(event) => onChange(Number(event.target.value) as Duration)}>
        {[15, 20, 30].map((minutes) => (
          <option key={minutes} value={minutes}>
            {minutes} minutes
          </option>
        ))}
      </select>
    </label>
  );
}

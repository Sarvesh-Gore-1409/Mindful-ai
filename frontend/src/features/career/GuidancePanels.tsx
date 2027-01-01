import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { EducationalResources } from '@/features/resources/EducationalResources';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, planSchema, weekdays } from '@/features/workspace/timetable';
import { useProfile } from '@/store/onboarding-preview.store';
import {
  education,
  method,
  progress,
  useCareerGuidance,
  type Concept,
  type Guidance,
  type Questionnaire,
} from './guidance-api';

const subjects: [string, string][] = [
  ['computing', 'Computing'],
  ['mathematics', 'Mathematics'],
  ['science', 'Science'],
  ['arts', 'Arts'],
  ['social-studies', 'Social studies'],
  ['languages', 'Languages'],
  ['business', 'Business'],
];
const interests: [string, string][] = [
  ['technology', 'Technology'],
  ['analysis', 'Working with data'],
  ['creative', 'Creative work'],
  ['people', 'Working with people'],
  ['business', 'Business'],
];
const educationLabels: Record<Questionnaire['education'], string> = {
  unspecified: 'Prefer not to say',
  school: 'Still completing secondary school',
  secondary: 'Completed secondary school',
  diploma: 'Completed diploma or vocational training',
  undergraduate: 'Completed undergraduate degree',
  postgraduate: 'Completed postgraduate degree',
};
const methodLabels: Record<Questionnaire['method'], string> = {
  video: 'Watch a demonstration',
  reading: 'Read and take notes',
  practice: 'Learn by doing',
};

type Service = ReturnType<typeof useCareerGuidance>;
type SavedService = Service & { data: Guidance };

export function CareerGuidancePanel({ roadmap = false }: { roadmap?: boolean }) {
  const service = useCareerGuidance();
  if (!service.account) return null;
  const { query } = service;
  return (
    <section className="panel stack">
      <h2>{roadmap ? 'Your personalized roadmap' : 'Personalized career and degree guidance'}</h2>
      {query.error && <p role="alert">{accountError(query.error)}</p>}
      {query.isError && (
        <button
          type="button"
          className="btn-secondary self-start"
          onClick={() => void query.refetch()}
        >
          Retry loading
        </button>
      )}
      {query.isPending && <p role="status">Loading your saved guidance…</p>}
      {query.data &&
        (roadmap ? (
          <RoadmapContent key={service.account.email} {...service} data={query.data} />
        ) : (
          <CareerContent key={service.account.email} {...service} data={query.data} />
        ))}
    </section>
  );
}

export function ConversationGuidance({ roadmap = false }: { roadmap?: boolean }) {
  const [open, setOpen] = useState(false);
  const href = roadmap ? '/dashboard/roadmap' : '/dashboard/career';
  return (
    <details className="mochi-card" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        {roadmap ? 'Open my personalized roadmap' : 'Discover and compare personalized careers'}
      </summary>
      {open && (
        <>
          <CareerGuidancePanel roadmap={roadmap} />
          <Link to={href}>{roadmap ? 'Open the roadmap page' : 'Open the career page'}</Link>
        </>
      )}
    </details>
  );
}

function ChoiceGroup({
  label,
  options,
  value,
  set,
}: {
  label: string;
  options: [string, string][];
  value: string[];
  set: (values: string[]) => void;
}) {
  return (
    <fieldset className="stack">
      <legend>{label}</legend>
      <div className="workspace-actions">
        {options.map(([id, title]) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={(event) =>
                set(event.target.checked ? [...value, id] : value.filter((item) => item !== id))
              }
            />{' '}
            {title}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function GeminiOption({ enabled, set }: { enabled: boolean; set: (value: boolean) => void }) {
  return (
    <label>
      <input type="checkbox" checked={enabled} onChange={(event) => set(event.target.checked)} />{' '}
      Use Gemini to personalize this request. The server sends selected questionnaire answers and
      catalog options to Google.
    </label>
  );
}

function CareerContent({ data, action, account }: SavedService) {
  const profile = useProfile((state) => state.profile);
  const saved = account?.workspace.profile as Partial<typeof profile> | undefined;
  const [answers, setAnswers] = useState<Questionnaire>(
    () =>
      data.questionnaire ?? {
        education: 'unspecified',
        subjects: [],
        interests: interests
          .filter(([id, title]) =>
            saved?.interests?.some((item) =>
              [id, title.toLowerCase()].includes(item.toLowerCase()),
            ),
          )
          .map(([id]) => id),
        skills: data.skills.filter((skill) =>
          saved?.skills
            ?.split(/[,;\n]+/)
            .some((item) => item.trim().toLowerCase() === skill.toLowerCase()),
        ),
        aspiration: data.careers.some(({ id }) => id === saved?.path) ? saved!.path! : 'explore',
        weeklyMinutes: (saved?.duration ?? profile.duration) * 7,
        method: 'practice',
      },
  );
  const [useGemini, setGemini] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [confirmation, setConfirmation] = useState<{ id: string; previous: string | null }>();
  const current = data.careers.find(({ id }) => id === data.selectedCareerId);
  const patch = (values: Partial<Questionnaire>) =>
    setAnswers((prior) => ({ ...prior, ...values }));
  const generate = (event: FormEvent) => {
    event.preventDefault();
    setFallback(false);
    setConfirmation(undefined);
    action.mutate(
      { path: '/career/recommendations', input: { questionnaire: answers, useGemini } },
      {
        onSuccess: (result) => setFallback(useGemini && result.recommendationSource === 'rules'),
      },
    );
  };
  return (
    <>
      <p>
        Explore up to two matches. Check admission and employer requirements for your location
        before making a decision.
      </p>
      {current && (
        <p>
          <strong>Confirmed learning goal:</strong> {current.title} ·{' '}
          <Link to="/dashboard/roadmap">Open roadmap</Link>
        </p>
      )}
      <details open={!data.questionnaire || undefined}>
        <summary>Career questionnaire</summary>
        <form className="stack" onSubmit={generate}>
          <div className="form-grid">
            <label className="field">
              Academic qualification
              <select
                value={answers.education}
                onChange={(event) => patch({ education: education.parse(event.target.value) })}
              >
                {education.options.map((item) => (
                  <option key={item} value={item}>
                    {educationLabels[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Career aspiration
              <select
                value={answers.aspiration}
                onChange={(event) => patch({ aspiration: event.target.value })}
              >
                <option value="explore">Explore different careers</option>
                {data.careers.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Learning minutes per week
              <input
                type="number"
                required
                min={15}
                max={1200}
                value={Number.isNaN(answers.weeklyMinutes) ? '' : answers.weeklyMinutes}
                onChange={(event) => patch({ weeklyMinutes: event.target.valueAsNumber })}
              />
            </label>
            <label className="field">
              Preferred learning method
              <select
                value={answers.method}
                onChange={(event) => patch({ method: method.parse(event.target.value) })}
              >
                {method.options.map((item) => (
                  <option key={item} value={item}>
                    {methodLabels[item]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ChoiceGroup
            label="Favorite subjects"
            options={subjects}
            value={answers.subjects}
            set={(values) => patch({ subjects: values })}
          />
          <ChoiceGroup
            label="Interests"
            options={interests}
            value={answers.interests}
            set={(values) => patch({ interests: values })}
          />
          <ChoiceGroup
            label="Skills you already use"
            options={data.skills.map((skill) => [skill, skill])}
            value={answers.skills}
            set={(values) => patch({ skills: values })}
          />
          <GeminiOption enabled={useGemini} set={setGemini} />
          <button type="submit" className="btn-primary self-start" disabled={action.isPending}>
            {data.recommendations.length ? 'Regenerate recommendations' : 'Find career matches'}
          </button>
        </form>
      </details>
      {action.isPending && <p role="status">Updating your career guidance…</p>}
      {action.error && <p role="alert">{accountError(action.error)}</p>}
      {fallback && (
        <p role="status">
          Gemini is unavailable. Your recommendations use the career catalog and your answers.
        </p>
      )}
      {data.recommendations.length > 0 && (
        <>
          <h3>Compare your matches</h3>
          <div className="card-grid">
            {data.recommendations.map((match) => (
              <article className="inset stack" key={match.id}>
                <h3>{match.title}</h3>
                <p>{match.suitability}</p>
                <p>
                  <strong>Skills</strong> {match.skills.join(', ')}
                </p>
                <p>
                  <strong>Skills to build</strong>{' '}
                  {match.gaps.join(', ') || 'Practice these skills in a project.'}
                </p>
                <p>{match.qualifications}</p>
                <strong>Degree routes to explore</strong>
                <ul>
                  {match.degrees.map((degree) => (
                    <li key={degree.field}>
                      {degree.field} ({degree.route}). {degree.eligibility}
                    </li>
                  ))}
                </ul>
                <p>
                  <strong>Project</strong> {match.project}
                </p>
                <ResourceLinks resources={match.resources} />
                <EducationalResources careerId={match.id} />
                <button
                  type="button"
                  className="btn-secondary self-start"
                  disabled={action.isPending || match.id === current?.id}
                  onClick={() => setConfirmation({ id: match.id, previous: data.selectedCareerId })}
                >
                  {match.id === current?.id ? 'Confirmed goal' : 'Choose this goal'}
                </button>
              </article>
            ))}
          </div>
        </>
      )}
      {confirmation && (
        <Confirmation
          onCancel={() => setConfirmation(undefined)}
          pending={action.isPending}
          label="Confirm career goal"
          onConfirm={() =>
            action.mutate(
              {
                path: '/career/select',
                input: {
                  careerId: confirmation.id,
                  previousCareerId: confirmation.previous,
                  confirmed: true,
                },
              },
              { onSuccess: () => setConfirmation(undefined) },
            )
          }
        >
          {current ? 'Replace your confirmed goal with ' : 'Set your confirmed goal to '}
          <strong>{data.careers.find(({ id }) => id === confirmation.id)?.title}</strong>? Your
          study progress stays saved by career.
        </Confirmation>
      )}
    </>
  );
}

function ResourceLinks({ resources }: { resources: Concept['resources'] }) {
  return (
    <ul>
      {resources.map((item) => (
        <li key={item.url}>
          <a href={item.url}>{item.title}</a> · {item.provider}
        </li>
      ))}
    </ul>
  );
}

function Confirmation({
  pending,
  label,
  onConfirm,
  onCancel,
  children,
}: {
  pending: boolean;
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <section className="inset stack" aria-label={label}>
      <div>{children}</div>
      <div className="workspace-actions">
        <button className="btn-primary" type="button" disabled={pending} onClick={onConfirm}>
          {label}
        </button>
        <button className="btn-secondary" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

const progressLabels = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
};

function RoadmapContent({ data, action }: SavedService) {
  const [useGemini, setGemini] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [schedule, setSchedule] = useState<Concept>();
  const { selectedCareerId, questionnaire, roadmap } = data;
  if (!selectedCareerId || !questionnaire)
    return (
      <p>
        Complete the questionnaire and confirm a goal in{' '}
        <Link to="/dashboard/career">career guidance</Link> to generate your roadmap.
      </p>
    );
  return (
    <>
      <p>
        Goal <strong>{data.careers.find(({ id }) => id === selectedCareerId)?.title}</strong>
      </p>
      <GeminiOption enabled={useGemini} set={setGemini} />
      <button
        type="button"
        className="btn-primary self-start"
        disabled={action.isPending}
        onClick={() => {
          setFallback(false);
          action.mutate(
            { path: '/roadmap/generate', input: { careerId: selectedCareerId, useGemini } },
            { onSuccess: (result) => setFallback(useGemini && result.roadmap?.source === 'rules') },
          );
        }}
      >
        {roadmap ? 'Regenerate roadmap' : 'Generate roadmap'}
      </button>
      {action.isPending && <p role="status">Updating your roadmap…</p>}
      {action.error && <p role="alert">{accountError(action.error)}</p>}
      {fallback && (
        <p role="status">
          Gemini is unavailable. Your roadmap uses catalog exercises and your study preferences.
        </p>
      )}
      {roadmap && (
        <>
          <p>
            {roadmap.method} Allow about {roadmap.sessionMinutes} minutes per session,{' '}
            {roadmap.weeklyMinutes} minutes per week, for approximately {roadmap.estimatedWeeks}{' '}
            {roadmap.estimatedWeeks === 1 ? 'week' : 'weeks'}.
          </p>
          <ol className="timeline stack">
            {roadmap.lessons.map(({ concept, estimatedMinutes, sessions, status, review }) => (
              <li className="inset stack" key={concept.id}>
                <h3>{concept.title}</h3>
                <p>
                  {concept.level}
                  {review && ' review'} · About {estimatedMinutes} minutes across {sessions}{' '}
                  {sessions === 1 ? 'session' : 'sessions'}
                </p>
                <p>
                  <strong>Prerequisites</strong> {concept.preparation}
                </p>
                <p>
                  <strong>Exercise</strong> {concept.exercise}
                </p>
                <p>
                  <strong>Project milestone</strong> {concept.milestone}
                </p>
                <ResourceLinks resources={concept.resources} />
                <EducationalResources conceptId={concept.id} level={concept.level} minutes={roadmap.sessionMinutes} />
                <details>
                  <summary>Knowledge check</summary>
                  <p>{concept.assessment.question}</p>
                  <details>
                    <summary>Reveal answer</summary>
                    <p>{concept.assessment.answer}</p>
                  </details>
                </details>
                <div className="workspace-actions">
                  <label className="field">
                    Progress for {concept.title}
                    <select
                      value={status}
                      disabled={action.isPending}
                      onChange={(event) =>
                        action.mutate({
                          path: `/roadmap/concepts/${concept.id}/progress`,
                          method: 'PATCH',
                          input: { status: progress.parse(event.target.value) },
                        })
                      }
                    >
                      {progress.options.map((item) => (
                        <option key={item} value={item}>
                          {progressLabels[item]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setSchedule(concept)}
                  >
                    Add to study block
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {schedule && (
        <ScheduleConcept
          key={schedule.id}
          concept={schedule}
          onCancel={() => setSchedule(undefined)}
        />
      )}
    </>
  );
}

function ScheduleConcept({ concept, onCancel }: { concept: Concept; onCancel: () => void }) {
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const [slot, setSlot] = useState('');
  const [notice, setNotice] = useState('');
  const slots = plan.value.week.flatMap((rows, day) =>
    rows
      .filter((row) => row.kind === 'learning')
      .map((row) => ({ id: [day, row.start, row.end].join('/'), day, row })),
  );
  const target = slots.find(({ id }) => id === slot);
  const save = async () => {
    if (!target) {
      setNotice('Choose an existing study block.');
      return;
    }
    setNotice('');
    try {
      const week = plan.value.week.map((rows, day) =>
        day !== target.day
          ? rows
          : rows.map((row) =>
              row === target.row
                ? { ...row, learningConcept: { id: concept.id, title: concept.title } }
                : row,
            ),
      );
      await plan.save({ ...plan.value, week });
      setNotice('Study concept added to your timetable.');
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  return (
    <Confirmation
      pending={plan.pending}
      label="Confirm study block"
      onCancel={onCancel}
      onConfirm={() => void save()}
    >
      <strong>{concept.title}</strong>{' '}
      {target?.row.learningConcept && target.row.learningConcept.id !== concept.id && (
        <>will replace {target.row.learningConcept.title} in the selected block.</>
      )}
      {slots.length ? (
        <label className="field">
          Timetable study block
          <select
            value={slot}
            onChange={(event) => {
              setSlot(event.target.value);
              setNotice('');
            }}
          >
            <option value="">Choose a block</option>
            {slots.map(({ id, day, row }) => (
              <option key={id} value={id}>
                {weekdays[day]} {row.start}–{row.end} · {row.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <Link to="/dashboard/timetable?proposal=1">
          Create and approve a timetable with learning time
        </Link>
      )}
      {notice && <span role="status">{notice}</span>}
    </Confirmation>
  );
}

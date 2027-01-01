import { useState } from 'react';
import { BookOpen, Compass, GraduationCap, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { EducationalResources } from '@/features/resources/EducationalResources';
import { useWorkspace } from '@/features/auth/workspace';
import { initialRoutine, routineSchema } from '@/features/workspace/goalRoutine';
import { emptyPlan, planSchema } from '@/features/workspace/timetable';
import { courses, discoveryQuestions, pathways, type CourseId } from './discoveryData';
import { useGenZWorkspace } from './useGenZWorkspace';
import './nextDashboard.css';

export function GenZDiscoveryPage() {
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Find your <em>next direction.</em>
        </h1>
        <p>Compare career ideas, degree pathways and free places to start learning.</p>
      </header>
      <Discovery />
    </div>
  );
}
export function Discovery({ onAsk }: { onAsk?: (text: string) => void }) {
  const workspace = useGenZWorkspace();
  const routine = useWorkspace('routine', routineSchema, initialRoutine);
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [notice, setNotice] = useState('');
  const question = discoveryQuestions[step];
  const results = pathways(answers);
  const shown = results.slice(page * 2, page * 2 + 2);
  const courseIds = [...new Set(shown.flatMap(({ courseIds }) => courseIds))].slice(0, 2);
  const status =
    routine.value.answers.status || workspace.journey.answers.situation?.toLowerCase() || '';
  const college = status.includes('college');
  const vote = (choice: string) => {
    if (!question) return;
    const values = answers[question.key] ?? [];
    if (values.includes(choice))
      setAnswers({ ...answers, [question.key]: values.filter((value) => value !== choice) });
    else if (values.length < 5) setAnswers({ ...answers, [question.key]: [...values, choice] });
  };
  const advance = (skip?: boolean) => {
    if (!question) return;
    if (skip) setAnswers({ ...answers, [question.key]: [] });
    else if (custom.trim())
      setAnswers({
        ...answers,
        [question.key]: [
          ...new Set([...(answers[question.key] ?? []), custom.trim().slice(0, 65)]),
        ].slice(0, 5),
      });
    setStep(step + 1);
    setCustom('');
    setPage(0);
  };
  const confirm = async (id: string) => {
    const option = results.find((item) => item.id === id);
    if (!option) return;
    try {
      await workspace.save(workspace.journey, { path: option.id, target: option.title });
      setNotice(option.title + ' saved to your career dashboard.');
      setSelected(undefined);
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  const saveCourse = async (id: CourseId) => {
    const current = routine.value.resources?.[id]?.saved;
    try {
      await routine.save({
        ...routine.value,
        resources: { ...routine.value.resources, [id]: { saved: !current, watched: false } },
      });
      setNotice(current ? 'Removed from saved courses.' : 'Course saved.');
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  return (
    <section className="mochi-card discovery-card" aria-label="Career and course discovery">
      {question ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            advance();
          }}
        >
          <h3>
            <Compass size={17} aria-hidden="true" /> {question.label}
          </h3>
          <p>
            Question {step + 1} of {discoveryQuestions.length}. Select up to five options.
          </p>
          <div className="mochi-card-actions">
            {question.choices.map((choice) => (
              <button
                type="button"
                key={choice}
                aria-pressed={answers[question.key]?.includes(choice) ?? false}
                onClick={() => vote(choice)}
              >
                {choice}
              </button>
            ))}
          </div>
          <label className="field">
            Or enter your own answer
            <input
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              maxLength={65}
            />
          </label>
          <div className="mochi-card-actions">
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStep(step - 1);
                  setCustom('');
                }}
              >
                Back
              </button>
            )}
            {step === 0 && (
              <button type="button" onClick={() => advance(true)}>
                I’m unsure · guide me
              </button>
            )}
            {step > 0 && (
              <button type="button" onClick={() => advance(true)}>
                Skip question
              </button>
            )}
            <button type="submit">
              {step === discoveryQuestions.length - 1 ? 'Show career ideas' : 'Continue'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <h3>
            <Sparkles size={18} aria-hidden="true" /> Careers to explore
          </h3>
          <p>These ideas use interests you shared. They are for exploration.</p>
          <div className="discovery-grid">
            {shown.map((path) => (
              <article className="mochi-card" key={path.id}>
                <h4>
                  <Compass size={16} aria-hidden="true" /> {path.title}
                </h4>
                <p>{path.description}</p>
                {path.matches.length > 0 && (
                  <p>Matches {path.matches.slice(0, 3).join(', ').toLowerCase()}.</p>
                )}
                <p>
                  <strong>Skills</strong> {path.skills.join(' · ')}
                </p>
                <details>
                  <summary>
                    <GraduationCap size={16} aria-hidden="true" />{' '}
                    {college ? 'Electives and practical skills' : 'Possible degree pathways'}
                  </summary>
                  <p>
                    {college
                      ? 'Use these topics to compare electives, clubs or projects in your current degree.'
                      : path.degree +
                        '. Typical subjects include ' +
                        path.skills.join(', ').toLowerCase() +
                        '.'}
                  </p>
                  <p>
                    Review official program pages for current entry requirements and recognition.
                  </p>
                  <p>
                    <strong>Try this project</strong> {path.project}
                  </p>
                </details>
                <details>
                  <summary>
                    <BookOpen size={16} aria-hidden="true" /> Preview a learning roadmap
                  </summary>
                  <ol>
                    {path.topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ol>
                </details>
                {selected === path.id ? (
                  <div className="mochi-card-actions">
                    <button
                      type="button"
                      disabled={workspace.pending}
                      onClick={() => void confirm(path.id)}
                    >
                      Confirm career selection
                    </button>
                    <button type="button" onClick={() => setSelected(undefined)}>
                      Keep exploring
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setSelected(path.id)}>
                    Select {path.title}
                  </button>
                )}
              </article>
            ))}
          </div>
          <div className="mochi-card-actions">
            {page > 0 && (
              <button type="button" onClick={() => setPage(page - 1)}>
                Previous careers
              </button>
            )}
            {(page + 1) * 2 < results.length && (
              <button type="button" onClick={() => setPage(page + 1)}>
                More career options
              </button>
            )}
            <button type="button" onClick={() => setStep(0)}>
              Review my answers
            </button>
          </div>
          <h3>Free courses and resources</h3>
          <EducationalResources careerId={shown[0]?.id} />
          <div className="discovery-grid">
            {courseIds.map((id) => {
              const course = courses[id];
              const saved = routine.value.resources?.[id]?.saved;
              return (
                <article className="mochi-card" key={id}>
                  <small>{course.provider}</small>
                  <h4>{course.title}</h4>
                  <p>{course.entry}</p>
                  <details>
                    <summary>View course details</summary>
                    <p>{course.topics}</p>
                    <p>{course.credential}</p>
                  </details>
                  <div className="mochi-card-actions">
                    <a href={course.url}>Start learning free</a>
                    <button
                      type="button"
                      disabled={routine.pending}
                      aria-pressed={saved ?? false}
                      onClick={() => void saveCourse(id)}
                    >
                      {saved ? 'Saved' : 'Save for later'}
                    </button>
                    {plan.present ? (
                      <button
                        type="button"
                        disabled={plan.pending}
                        onClick={() => {
                          void plan
                            .save({
                              ...plan.value,
                              settings: { ...plan.value.settings, learningCourse: id },
                            })
                            .then(() => setNotice('Course attached to your approved study block.'))
                            .catch((error: unknown) => setNotice(accountError(error)));
                        }}
                      >
                        Add to my timetable
                      </button>
                    ) : (
                      <Link to="/dashboard/assistant?topic=timetable">Plan study time</Link>
                    )}
                    {onAsk ? (
                      <button
                        type="button"
                        onClick={() => onAsk('Explain ' + course.topics.split(',')[0])}
                      >
                        Ask Mochi
                      </button>
                    ) : (
                      <Link
                        to={
                          '/dashboard/assistant?topic=' +
                          encodeURIComponent(course.topics.split(',')[0] ?? course.title)
                        }
                      >
                        Ask Mochi
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <Link to="/dashboard/roadmap">Open my saved career roadmap</Link>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

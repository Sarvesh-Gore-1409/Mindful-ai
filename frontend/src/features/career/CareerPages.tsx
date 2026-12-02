import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { GoalQuiz } from '@/features/goal-discovery/GoalQuiz';
import { useProfile, type Duration } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { careerPaths, recommend, type CareerPath } from './paths';

function CareerCard({ path }: { path: CareerPath }) {
  const update = useProfile((state) => state.update);
  return (
    <article className="panel glass stack">
      <h2>{path.title}</h2>
      <p>{path.description}</p>
      <ul className="pill-list">
        {path.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
      <p>First learning milestone: {path.topics[0]}.</p>
      <Link
        className="btn-secondary self-start"
        to="/dashboard/roadmap"
        onClick={() => update({ path: path.id })}
      >
        Explore {path.title} roadmap
      </Link>
    </article>
  );
}

export function CareerPage() {
  const { profile, update } = useProfile();
  const [quiz, setQuiz] = useState(false);
  const paths = recommend(profile.interests, profile.work);
  return (
    <div className="stack">
      <PreviewHeading title="AI Career Guidance">
        Explore scripted career suggestions based on your preferences.
      </PreviewHeading>
      <section className="panel stack">
        <h2>Your career preferences</h2>
        <dl className="summary">
          <div>
            <dt>Career target</dt>
            <dd>{profile.target || 'Exploring options'}</dd>
          </div>
          <div>
            <dt>Interests</dt>
            <dd>{profile.interests.join(', ') || 'Choose interests in the discovery quiz'}</dd>
          </div>
          <div>
            <dt>Work preference</dt>
            <dd>{profile.work || 'Open to ideas'}</dd>
          </div>
          <div>
            <dt>Existing skills</dt>
            <dd>{profile.skills || 'Add skills in onboarding'}</dd>
          </div>
          <div>
            <dt>Daily learning</dt>
            <dd>{profile.duration} minutes</dd>
          </div>
        </dl>
        <button className="btn-primary self-start" onClick={() => setQuiz(!quiz)}>
          {quiz ? 'Close career quiz' : 'Open career discovery quiz'}
        </button>
        {quiz && (
          <GoalQuiz
            initial={profile}
            onComplete={(answers) => {
              update({ ...answers, path: recommend(answers.interests, answers.work)[0]?.id ?? '' });
              setQuiz(false);
            }}
          />
        )}
      </section>
      <h2>Suggested paths and skills</h2>
      <div className="card-grid">
        {paths.map((path) => (
          <CareerCard key={path.id} path={path} />
        ))}
      </div>
    </div>
  );
}

export function RoadmapPage() {
  const { profile, update } = useProfile();
  const { events, award } = useRewards();
  const [started, setStarted] = useState('');
  const path =
    careerPaths.find((item) => item.id === profile.path) ??
    recommend(profile.interests, profile.work)[0]!;
  const total = path.topics.filter(
    (_, index) => events['milestone:' + path.id + '-' + index],
  ).length;
  const reflection = Boolean(events['quiz:focus-recall']);
  return (
    <div className="stack">
      <PreviewHeading title="Personalized Learning Roadmaps">
        Illustrative beginner milestones you can try at your own pace.
      </PreviewHeading>
      <div className="panel stack">
        <div className="form-grid">
          <label className="field">
            Career path
            <select
              value={path.id}
              onChange={(event) => {
                update({ path: event.target.value });
                setStarted('');
              }}
            >
              {careerPaths.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Daily learning duration
            <select
              value={profile.duration}
              onChange={(event) => update({ duration: Number(event.target.value) as Duration })}
            >
              {[15, 20, 30].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          {total} of {path.topics.length} milestones completed
        </p>
        <progress
          aria-label="Roadmap milestones completed"
          value={total}
          max={path.topics.length}
        />
        <p role="status">
          {reflection
            ? 'Learning reflection milestone completed in the assistant.'
            : 'Try the assistant’s sample quiz to complete a learning reflection milestone.'}
        </p>
      </div>
      <ol className="timeline stack">
        {path.topics.map((topic, index) => {
          const id = path.id + '-' + index;
          const complete = Boolean(events['milestone:' + id]);
          return (
            <li key={id} className="panel stack">
              <h2>
                {complete ? <CheckCircle2 aria-hidden="true" /> : <BookOpen aria-hidden="true" />}{' '}
                {topic}
              </h2>
              <p>
                {profile.duration * (index > 2 ? 2 : 1)} minutes ·{' '}
                {index > 2 ? 'Foundations plus practice' : 'Beginner'} ·{' '}
                {complete ? 'Completed' : started === id ? 'In progress' : 'Ready'}
              </p>
              <p>
                Prerequisite: {index === 0 ? 'None' : path.topics[index - 1]}. Resource placeholder:
                introductory guide and one short exercise.
              </p>
              {!complete &&
                (started === id ? (
                  <button
                    className="btn-primary self-start"
                    onClick={() => {
                      award('milestone', id);
                      setStarted('');
                    }}
                  >
                    Mark milestone complete
                  </button>
                ) : (
                  <button className="btn-secondary self-start" onClick={() => setStarted(id)}>
                    Start learning
                  </button>
                ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { GoalQuiz } from '@/features/goal-discovery/GoalQuiz';
import { useProfile, type Duration } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { CareerGuidancePanel } from './GuidancePanels';
import { careerPaths, recommend, type CareerPath } from './paths';

function CareerSyncAlert() {
  const sync = useWorkspaceSync();
  if (!sync.signedIn || !sync.error) return null;
  return (
    <div className="inset action-row" role="alert">
      <span>{accountError(sync.error)}</span>
      {sync.retryLast && (
        <button
          type="button"
          className="btn-secondary"
          disabled={sync.pending}
          onClick={() => void sync.retryLast?.()}
        >
          Retry save
        </button>
      )}
    </div>
  );
}

function CareerCard({ path }: { path: CareerPath }) {
  const update = useProfile((state) => state.update);
  const sync = useWorkspaceSync();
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
        onClick={() => {
          if (sync.signedIn) void sync.saveProfilePatch({ path: path.id });
          else update({ path: path.id });
        }}
      >
        Explore {path.title} roadmap
      </Link>
    </article>
  );
}

export function CareerPage() {
  const { profile, update } = useProfile();
  const sync = useWorkspaceSync();
  const [quiz, setQuiz] = useState(false);
  const paths = recommend(profile.interests, profile.work);
  return (
    <div className="stack">
      <PreviewHeading title="AI Career Guidance">
        {sync.signedIn
          ? 'Save your career target, interests, and suggested paths to your account.'
          : 'Explore scripted career suggestions based on your preferences.'}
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
              const patch = {
                ...answers,
                path: recommend(answers.interests, answers.work)[0]?.id ?? '',
              };
              if (sync.signedIn) {
                void sync.saveProfilePatch(patch, 'Career preferences saved.').then((ok) => {
                  if (ok) setQuiz(false);
                });
              } else {
                update(patch);
                setQuiz(false);
              }
            }}
          />
        )}
        {sync.signedIn && sync.pending && <p role="status">Saving career preferences…</p>}
        {sync.signedIn && sync.notice && <p role="status">{sync.notice}</p>}
        <CareerSyncAlert />
      </section>
      <CareerGuidancePanel />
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
  const sync = useWorkspaceSync();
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
        {sync.signedIn
          ? 'Your selected roadmap path and completed milestones are saved to your account.'
          : 'Illustrative beginner milestones you can try at your own pace.'}
      </PreviewHeading>
      <CareerGuidancePanel roadmap />
      <div className="panel stack">
        <div className="form-grid">
          <label className="field">
            Career path
            <select
              value={path.id}
              disabled={sync.signedIn && sync.pending}
              onChange={(event) => {
                const nextPath = event.target.value;
                setStarted('');
                if (sync.signedIn) {
                  void sync.saveProfilePatch({ path: nextPath }, 'Roadmap selection saved.');
                } else {
                  update({ path: nextPath });
                }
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
              disabled={sync.signedIn && sync.pending}
              onChange={(event) => {
                const duration = Number(event.target.value) as Duration;
                if (sync.signedIn) {
                  void sync.saveProfilePatch({ duration }, 'Learning duration saved.');
                } else {
                  update({ duration });
                }
              }}
            >
              {[15, 20, 30].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
        {sync.signedIn && sync.pending && <p role="status">Saving roadmap changes…</p>}
        {sync.signedIn && sync.notice && <p role="status">{sync.notice}</p>}
        <CareerSyncAlert />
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

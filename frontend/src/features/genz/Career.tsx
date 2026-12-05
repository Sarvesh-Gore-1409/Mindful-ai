import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Compass, GitCompareArrows } from 'lucide-react';
import { careerPaths, interests, type CareerPath } from '@/features/career/paths';
import { accountError } from '@/features/auth/account-api';
import { useRewards } from '@/store/gamification-preview.store';
import { useGenZWorkspace } from './useGenZWorkspace';
import { interestCategories, journeyCareers } from './journey';

const flow = [
  'Interests',
  'Skills',
  'Career possibilities',
  'Selected career',
  'Learning roadmap',
  'Daily practice',
];
const art: Partial<Record<CareerPath['id'], number>> = {
  software: 1,
  games: 3,
  design: 2,
  data: 1,
  projects: 0,
  marketing: 2,
  cyber: 3,
};
const resources: Record<CareerPath['id'], [string, string]> = {
  software: [
    'MDN web development course',
    'https://developer.mozilla.org/en-US/docs/Learn_web_development',
  ],
  games: [
    'Godot getting started',
    'https://docs.godotengine.org/en/stable/getting_started/introduction/index.html',
  ],
  design: ['W3C accessibility fundamentals', 'https://www.w3.org/WAI/fundamentals/'],
  data: ['PostgreSQL SQL tutorial', 'https://www.postgresql.org/docs/current/tutorial-sql.html'],
  projects: ['Scrum Guide', 'https://scrumguides.org/'],
  marketing: ['Google Search Central documentation', 'https://developers.google.com/search/docs'],
  cyber: ['CISA Secure Our World', 'https://www.cisa.gov/secure-our-world'],
};
export function GenZCareer() {
  const workspace = useGenZWorkspace();
  const [comparison, setComparison] = useState<CareerPath[]>([]);
  const [candidate, setCandidate] = useState<CareerPath>();
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState(
    workspace.journey.careerNotes ?? { style: '', shortGoal: '', longGoal: '' },
  );
  const [editedInterests, setEditedInterests] = useState(workspace.journey.answers.interests ?? '');
  const [editedSkills, setEditedSkills] = useState(workspace.journey.answers.skills ?? '');
  const categories = [
    ...new Set([...workspace.profile.interests, ...interestCategories(workspace.journey.answers)]),
  ];
  const recommended = journeyCareers(
    workspace.journey.answers,
    workspace.journey.careerNotes?.style,
  );
  const ordered = [
    ...recommended,
    ...careerPaths.filter((path) => !recommended.some(({ id }) => id === path.id)),
  ];
  const choose = async () => {
    if (!candidate) return;
    try {
      await workspace.save(workspace.journey, { path: candidate.id, target: candidate.title });
      setNotice(candidate.title + ' saved as your career goal.');
      setCandidate(undefined);
    } catch {
      /* Keep the selection visible for retry. */
    }
  };
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Career discovery</p>
        <h1>
          Discover what <em>you could become.</em>
        </h1>
        <p>
          Try a small project, compare the skills you’d use, and choose a direction when you’re
          ready.
        </p>
      </header>
      <details className="panel stack">
        <summary>My interests, strengths and goals</summary>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void workspace
              .save(
                {
                  ...workspace.journey,
                  careerNotes: notes,
                  answers: {
                    ...workspace.journey.answers,
                    interests: editedInterests.trim(),
                    skills: editedSkills.trim(),
                  },
                },
                {
                  skills: editedSkills.trim(),
                  interests: interestCategories({
                    ...workspace.journey.answers,
                    interests: editedInterests.trim(),
                    skills: editedSkills.trim(),
                  }),
                },
              )
              .then(() => setNotice('Career preferences saved and recommendations refreshed.'))
              .catch(() => undefined);
          }}
        >
          <label className="field">
            Interests
            <input
              maxLength={240}
              value={editedInterests}
              onChange={(event) => setEditedInterests(event.target.value)}
            />
          </label>
          <label className="field">
            Strengths
            <input
              maxLength={240}
              value={editedSkills}
              onChange={(event) => setEditedSkills(event.target.value)}
            />
          </label>
          <label className="field">
            How I like to work
            <select
              value={notes.style}
              onChange={(event) => setNotes({ ...notes, style: event.target.value })}
            >
              <option value="">Still exploring</option>
              {['Creative', 'Analytical', 'People and management', 'Technical'].map((style) => (
                <option key={style}>{style}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Short-term goal
            <input
              maxLength={240}
              value={notes.shortGoal}
              onChange={(event) => setNotes({ ...notes, shortGoal: event.target.value })}
            />
          </label>
          <label className="field">
            Long-term goal
            <input
              maxLength={240}
              value={notes.longGoal}
              onChange={(event) => setNotes({ ...notes, longGoal: event.target.value })}
            />
          </label>
          <button className="btn-primary self-start" type="submit" disabled={workspace.pending}>
            Save and refresh recommendations
          </button>
        </form>
      </details>
      <ol className="genz-career-flow" aria-label="Career pathway">
        {flow.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
      {workspace.profile.target && (
        <p>
          Selected career goal <strong>{workspace.profile.target}</strong> ·{' '}
          <Link to="/dashboard/roadmap">View my roadmap</Link>
        </p>
      )}
      {candidate && (
        <section className="panel stack" aria-label="Confirm career goal">
          <h2>Choose {candidate.title}?</h2>
          <p>Your roadmap will use this direction. Your approved timetable stays in place.</p>
          <div className="workspace-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={workspace.pending}
              onClick={() => void choose()}
            >
              {workspace.pending ? 'Saving…' : 'Confirm career goal'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setCandidate(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
      {workspace.error && <p role="alert">{accountError(workspace.error)}</p>}
      <div className="card-grid">
        {ordered.map((path) => {
          const matches = path.interests
            .map((index) => interests[index]!)
            .filter((tag) => categories.includes(tag));
          const selected = comparison.includes(path);
          return (
            <article className="genz-card genz-career-card" key={path.id}>
              <img
                src={import.meta.env.BASE_URL + 'landing-pillar-' + art[path.id] + '.webp'}
                width={420}
                height={250}
                loading="lazy"
                alt=""
              />
              <h2>{path.title}</h2>
              <p>{path.description}</p>
              {matches.length > 0 && (
                <p>
                  <strong>Related interests</strong> {matches.join(', ')}
                </p>
              )}
              <details>
                <summary>Explore career</summary>
                <div className="stack">
                  <p>
                    <strong>Skills to build</strong> {path.skills.join(', ')}
                  </p>
                  {workspace.profile.skills && (
                    <p>
                      <strong>Your learning interests</strong> {workspace.profile.skills}
                    </p>
                  )}
                  <p>
                    <strong>First milestone</strong> {path.topics[0]}
                  </p>
                  <a href={resources[path.id][1]}>{resources[path.id][0]}</a>
                </div>
              </details>
              <div className="workspace-actions">
                <button
                  className="btn-secondary"
                  type="button"
                  aria-pressed={selected}
                  disabled={!selected && comparison.length >= 3}
                  onClick={() =>
                    setComparison(
                      selected ? comparison.filter((item) => item !== path) : [...comparison, path],
                    )
                  }
                >
                  <GitCompareArrows size={16} aria-hidden="true" /> Compare
                </button>
                <button
                  className="btn-primary"
                  type="button"
                  onClick={() => {
                    setCandidate(path);
                    setNotice('');
                    document.getElementById('main-content')?.scrollIntoView({ block: 'start' });
                  }}
                >
                  Select this career
                </button>
              </div>
              <Link to={'/dashboard/assistant?topic=' + encodeURIComponent(path.title)}>
                Ask Mira about this career
              </Link>
            </article>
          );
        })}
      </div>
      {comparison.length > 0 && (
        <section className="panel stack">
          <h2>Compare careers</h2>
          <div className="genz-week">
            {comparison.map((path) => (
              <article key={path.id}>
                <h3>{path.title}</h3>
                <p>{path.skills.join(', ')}</p>
                <p>{path.topics[0]}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function GenZRoadmap() {
  const { profile } = useGenZWorkspace();
  const selected = careerPaths.find(({ id }) => id === profile.path);
  const { events, award } = useRewards();
  if (!selected)
    return (
      <div className="genz-dashboard">
        <header className="genz-masthead">
          <h1>
            Your learning <em>roadmap.</em>
          </h1>
          <p>Choose a career direction to get a personal set of milestones.</p>
        </header>
        <Link className="btn-primary self-start" to="/dashboard/career">
          <Compass size={16} aria-hidden="true" /> Discover careers
        </Link>
      </div>
    );
  const done = selected.topics.filter(
    (_, index) => events['milestone:' + selected.id + '-' + index],
  ).length;
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Learning roadmap</p>
        <h1>
          Learn <em>{selected.title.toLowerCase()}.</em>
        </h1>
        <p>{selected.skills.join(' · ')}</p>
      </header>
      <div className="panel stack">
        <p>
          {done} of {selected.topics.length} milestones completed
        </p>
        <progress
          className="genz-progress"
          aria-label="Roadmap milestones completed"
          value={done}
          max={selected.topics.length}
        />
        <div className="workspace-actions">
          <Link to="/dashboard/timetable?proposal=1">Plan a learning block</Link>
          <Link to="/dashboard/games">Practice with games</Link>
        </div>
      </div>
      <ol className="timeline stack">
        {selected.topics.map((topic, index) => {
          const id = selected.id + '-' + index;
          const complete = Boolean(events['milestone:' + id]);
          return (
            <li className="panel stack" key={id}>
              <h2>
                <BookOpen size={20} aria-hidden="true" /> {topic}
              </h2>
              <p>
                {profile.duration * (index > 2 ? 2 : 1)} min ·{' '}
                {complete ? 'Completed' : 'Ready to practice'}
              </p>
              <div className="workspace-actions">
                <a href={resources[selected.id][1]}>{resources[selected.id][0]}</a>
                <Link to={'/dashboard/assistant?topic=' + encodeURIComponent(topic)}>Ask Mira</Link>
              </div>
              <button
                type="button"
                disabled={complete}
                className="btn-secondary self-start"
                onClick={() => award('milestone', id)}
              >
                {complete ? 'Milestone complete' : 'Mark milestone complete'}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

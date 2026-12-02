import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Coffee,
  Compass,
  GraduationCap,
  Shield,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import { FocusTimer } from '@/features/focus/FocusTimer';
import { TaperingTracker } from '@/features/detox/TaperingTracker';
import { BreakStatus } from '@/features/offline-activities/OfflineMatcher';
import { useFocus } from '@/store/focus-preview.store';
import { useIntervention } from '@/store/intervention-preview.store';
import { useProfile, experiences } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { careerPaths, recommend } from '@/features/career/paths';
import { useWellness } from '@/store/wellness-preview.store';

export function DashboardPage() {
  const profile = useProfile((state) => state.profile);
  const { points, events } = useRewards();
  const status = useFocus((state) => state.status);
  const breakRunning = useWellness((state) => state.breakStatus === 'Running');
  const student = profile.cohort === 'student';
  const path =
    careerPaths.find((item) => item.id === profile.path) ??
    recommend(profile.interests, profile.work)[0]!;
  const progress = path.topics.filter(
    (_, index) => events['milestone:' + path.id + '-' + index],
  ).length;
  const sessions = Object.values(events).filter((value) => value === 'focus').length;
  const metrics = student
    ? [
        ['Daily study streak', '4 days', 'Sample streak'],
        ['Exam milestone progress', '2 of 5', 'Sample roadmap'],
        ['Focus score', '78/100', 'Illustrative score'],
        ['Learning roadmap progress', progress + ' of ' + path.topics.length, 'Demo milestones'],
        ['Completed study sessions', String(sessions), 'This preview'],
        ['Daily learning time', profile.duration + ' min', 'Your goal'],
      ]
    : [
        ['Disconnect hours', '2 hours', 'Sample after-work time'],
        ['Digital stress self-assessment', 'Moderate', 'Illustrative self-report'],
        ['Work-life balance', 'Steady', 'Illustrative self-report'],
        ['Completed focus sessions', String(sessions), 'This preview'],
        [
          'Professional learning progress',
          progress + ' of ' + path.topics.length,
          'Demo milestones',
        ],
        ['Daily digital wellness goal', profile.reduction + ' min', 'Recreational browsing target'],
      ];
  const open = (reason: 'focus' | 'restricted' | 'preview', trigger: HTMLElement) =>
    useIntervention.getState().open(reason, trigger, useFocus.getState().context);

  return (
    <div className="stack dashboard-page">
      <section className="hero-section dashboard-hero glass">
        <div className="stack">
          <p className="eyebrow">{experiences[profile.cohort]} · Interactive preview</p>
          <h1>{student ? 'Make room for better study.' : 'Make room for focused work.'}</h1>
          <p>
            Set the pace for your{' '}
            {student
              ? 'study goals and career exploration'
              : 'projects, digital boundaries, and career growth'}
            .
          </p>
        </div>
        <div className="hero-symbol" aria-hidden="true">
          {student ? <GraduationCap /> : <Compass />}
        </div>
      </section>
      <section className="stack" aria-label="Dashboard metrics">
        <div className="section-title">
          <h2>Your overview</h2>
          <span className="eyebrow">Sample and local values</span>
        </div>
        <div className="metric-grid">
          {metrics.map(([title, value, note]) => (
            <article className="panel metric-card" key={title}>
              <h3>{title}</h3>
              <p className="metric-value">{value}</p>
              <p>{note}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <h2>Quick actions</h2>
        <div className="action-row">
          <button
            className="btn-primary"
            aria-disabled={status === 'Running' || status === 'Paused' || breakRunning}
            onClick={(event) => {
              if (status === 'Running' || status === 'Paused' || breakRunning) return;
              const focus = useFocus.getState();
              focus.configure(25, student ? 'Exam preparation' : 'Professional project');
              focus.start();
              open('focus', event.currentTarget);
            }}
          >
            <Timer aria-hidden="true" /> Start 25-Min Focus Block
          </button>
          <button
            className="btn-secondary"
            onClick={(event) => open('restricted', event.currentTarget)}
          >
            <Shield aria-hidden="true" /> Simulate Restricted App Launch
          </button>
          <Link className="btn-secondary" to="/dashboard/offline">
            <Coffee aria-hidden="true" /> Take an Offline Break
          </Link>
          <Link className="btn-secondary" to="/dashboard/roadmap">
            <BookOpen aria-hidden="true" /> Explore My Learning Roadmap
          </Link>
          <button
            className="btn-secondary"
            onClick={(event) => open('preview', event.currentTarget)}
          >
            <Sparkles aria-hidden="true" /> Ask MindfulStep AI
          </button>
        </div>
      </section>
      <BreakStatus />
      <div className="dashboard-grid">
        <FocusTimer />
        <div className="stack">
          <section className="panel stack">
            <h2>{student ? "Today's study goals" : 'Project focus and digital boundaries'}</h2>
            <p>
              {profile.goals ||
                (student
                  ? 'Choose one subject to review and one concept to practice.'
                  : 'Pick a project outcome and protect one block for uninterrupted work.')}
            </p>
            <p>
              Daily focus target: {profile.focus} minutes · {profile.hours || 'Flexible hours'}
            </p>
            <Link to="/dashboard/productivity">
              {student ? 'Open subject focus planner' : 'Open work session planner'}{' '}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </section>
          <TaperingTracker compact />
        </div>
      </div>
      <div className="card-grid">
        <section className="panel glass stack">
          <h2>
            <BookOpen aria-hidden="true" />{' '}
            {student
              ? 'Exam preparation and learning milestones'
              : 'Professional development and career growth'}
          </h2>
          <p>
            {student
              ? 'Sample exam milestone: practice three questions from a past paper.'
              : 'Sample skill milestone: document one repeatable project workflow.'}
          </p>
          <p>
            Next {path.title.toLowerCase()} milestone:{' '}
            {path.topics.find((_, index) => !events['milestone:' + path.id + '-' + index]) ??
              'All sample milestones completed'}
            .
          </p>
          <Link to="/dashboard/roadmap">Open learning roadmap →</Link>
        </section>
        <section className="panel glass stack">
          <h2>
            <Compass aria-hidden="true" /> Career exploration
          </h2>
          <p>
            {profile.target || path.title} · {profile.duration} minutes daily
          </p>
          <Link to="/dashboard/career">Explore career paths →</Link>
        </section>
        <section className="panel stack">
          <h2>
            <Trophy aria-hidden="true" /> Gamification progress
          </h2>
          <p className="metric-value reward-text" role="status">
            {points} points
          </p>
          <Link to="/dashboard/gamification">View achievements →</Link>
        </section>
        {!student && (
          <section className="panel stack">
            <h2>
              <Coffee aria-hidden="true" /> Offline break recommendations
            </h2>
            <p>Try a short break based on your time, energy, and setting.</p>
            <Link to="/dashboard/offline">Match an offline activity →</Link>
          </section>
        )}
      </div>
    </div>
  );
}

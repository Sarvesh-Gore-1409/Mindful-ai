import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  BriefcaseBusiness,
  Compass,
  GraduationCap,
  Leaf,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  [
    Activity,
    'Browser activity',
    'Explore how configurable site categories could support future consent-based monitoring.',
  ],
  [Leaf, 'Adaptive detox', 'Move through three weeks of voluntary goals at your own pace.'],
  [
    Brain,
    'Contextual interventions',
    'Try a scripted assistant conversation during a simulated distraction.',
  ],
  [
    Timer,
    'Focus and productivity',
    'Start a timed block for study, a project, or career learning.',
  ],
  [
    Trophy,
    'Gamification',
    'Earn demonstration points for completing a session, break, or milestone.',
  ],
  [Compass, 'AI career discovery', 'Explore paths using a three-question, rule-based quiz.'],
  [BookOpen, 'Learning roadmaps', 'Work through sample milestones at 15, 20, or 30 minutes daily.'],
  [Leaf, 'Offline activities', 'Find a break that matches your time, energy, and setting.'],
  [
    BarChart3,
    'Wellness analytics',
    'Explore example charts for browsing, focus, learning, and habits.',
  ],
] as const;

const steps = [
  'Discover your goals',
  'Personalize your experience',
  'Understand your digital habits',
  'Start a focused session',
  'Receive contextual guidance',
  'Build healthier habits gradually',
  'Develop career skills',
];

export function LandingPage() {
  const [student, setStudent] = useState(true);
  const metrics = student
    ? [
        ['Study streak', '4 days'],
        ['Focus score', '78 / 100'],
      ]
    : [
        ['Disconnect time', '2 hours'],
        ['Work-life balance', 'Steady'],
      ];
  return (
    <div className="landing-page stack">
      <section aria-labelledby="hero-title" className="landing-hero">
        <div className="hero-copy stack">
          <p className="eyebrow">
            <Sparkles aria-hidden="true" /> Focus Better. Live Mindfully. Grow Smarter.
          </p>
          <h1 id="hero-title">
            Take Control of Your <em>Digital Life.</em>
          </h1>
          <h2>Build Better Habits. Stay Focused. Discover Your Potential.</h2>
          <p>
            MindfulStep AI combines intelligent digital detox, personalized productivity,
            gamification and AI-powered career guidance to help you transform screen time into
            meaningful progress.
          </p>
          <div className="action-row">
            <Link to="/onboarding" className="btn-primary">
              Start Your Mindful Journey <ArrowRight aria-hidden="true" />
            </Link>
            <Link to="/dashboard" className="btn-secondary">
              Explore the Dashboard
            </Link>
          </div>
        </div>
        <section
          className="landing-preview panel glass stack"
          aria-label="Interactive dashboard preview"
        >
          <div className="preview-top">
            <img src={import.meta.env.BASE_URL + 'favicon.svg'} width="36" height="36" alt="" />
            <div>
              <h2>Dashboard preview</h2>
              <p>Illustrative values</p>
            </div>
          </div>
          <div className="action-row segment" aria-label="Preview experience">
            <button
              type="button"
              className="btn-secondary"
              aria-pressed={student}
              onClick={() => setStudent(true)}
            >
              Student
            </button>
            <button
              type="button"
              className="btn-secondary"
              aria-pressed={!student}
              onClick={() => setStudent(false)}
            >
              Knowledge worker
            </button>
          </div>
          <div className="metric-grid" aria-live="polite">
            {metrics.map(([label, value]) => (
              <div className="inset" key={label}>
                <p>{label}</p>
                <p className="metric-value">{value}</p>
              </div>
            ))}
          </div>
          <div className="inset preview-focus">
            <div>
              <p className="eyebrow">Next focus block</p>
              <p>{student ? 'Exam preparation' : 'Professional project'}</p>
            </div>
            <strong className="metric-value">25:00</strong>
          </div>
          <div className="inset stack">
            <p className="inline-icon">
              <Leaf aria-hidden="true" /> Week 2 · Gentle Nudges
            </p>
            <progress aria-label="Illustrative recreational browsing used" value={24} max={30} />
            <p>24 of 30 sample minutes</p>
          </div>
        </section>
      </section>

      <section className="panel stack landing-section">
        <h2>Turn Digital Distractions into Meaningful Progress.</h2>
        <p>
          Excessive digital consumption, unproductive browsing, and inconsistent habits can make
          studying and working harder. MindfulStep brings academic distractions, workplace
          technostress, and career clarity into one experience.
        </p>
      </section>

      <section className="stack landing-section">
        <h2>Find tools for a more focused day</h2>
        <div className="card-grid">
          {features.map(([Icon, title, detail]) => (
            <details className="panel feature-card" key={title}>
              <summary>
                <Icon aria-hidden="true" /> {title}
              </summary>
              <p>{detail}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="stack landing-section">
        <h2>Choose your experience</h2>
        <p>Choose the journey that fits your goals, regardless of age or generation.</p>
        <div className="card-grid">
          <article className="panel stack">
            <h3>
              <GraduationCap aria-hidden="true" /> Gen Z / Student
            </h3>
            <p>Plan study blocks, practice for exams, and explore career paths.</p>
          </article>
          <article className="panel stack">
            <h3>
              <BriefcaseBusiness aria-hidden="true" /> Millennial / Knowledge Worker
            </h3>
            <p>Protect work-life boundaries, focus on projects, and develop professional skills.</p>
          </article>
        </div>
      </section>

      <section className="stack landing-section">
        <h2>How it works</h2>
        <ol className="steps-list">
          {steps.map((step) => (
            <li className="panel" key={step}>
              {step}
            </li>
          ))}
        </ol>
      </section>
      <section className="panel stack landing-section">
        <h2>
          <ShieldCheck aria-hidden="true" /> Privacy and control
        </h2>
        <p>
          This preview uses sample data and voluntary local interactions. Planned browser monitoring
          will require consent, explain what is collected, minimize collection, and provide user
          controls for monitoring and interventions.
        </p>
        <Link className="inline-icon" to="/dashboard/privacy">
          <LockKeyhole aria-hidden="true" /> Preview privacy controls
        </Link>
      </section>
    </div>
  );
}

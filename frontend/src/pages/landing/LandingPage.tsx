import { Link } from 'react-router-dom';

const PLANNED_MODULES = [
  'Consent-Based Browser Activity Monitoring (Chrome Manifest V3)',
  'Adaptive Digital Detox & Focus Timer',
  'Habit Gamification (XP, Streaks & Challenges)',
  'AI Career Guidance & Personalized Learning Roadmaps',
  'AI Career & Productivity Chatbot',
  'Analytics, Reports & Privacy Controls',
];

export function LandingPage() {
  return (
    <div className="landing-page">
      <section aria-labelledby="hero-title" className="hero-section">
        <p className="badge">Phase 1 Foundation — Development Build</p>
        <h1 id="hero-title">Build healthier digital habits. Focus better. Grow your career.</h1>
        <p>
          MindfulStep AI combines digital wellness, productivity management, gamification and
          personalized career guidance to help users make more intentional use of technology.
        </p>
        <div className="action-row">
          <Link to="/register" className="btn-primary">
            Get Started (Planned)
          </Link>
          <Link to="/login" className="btn-secondary">
            Sign In (Planned)
          </Link>
          <Link to="/dashboard" className="btn-secondary">
            Explore Dashboard Placeholder
          </Link>
        </div>
      </section>

      <section aria-labelledby="modules-title" className="modules-section">
        <h2 id="modules-title">Planned Platform Modules</h2>
        <ul>
          {PLANNED_MODULES.map((moduleName) => (
            <li key={moduleName}>{moduleName}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

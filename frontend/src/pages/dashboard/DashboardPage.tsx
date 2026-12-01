const DASHBOARD_SECTIONS = [
  {
    title: 'Digital Wellness Overview',
    note: 'Summary metrics will appear here once backend and extension modules are connected.',
  },
  {
    title: 'Browser Usage',
    note: 'Consent-gated domain usage summaries will be displayed here in a future phase.',
  },
  {
    title: 'Focus Sessions',
    note: 'Focus timer and productivity session tracking will be implemented in a future phase.',
  },
  {
    title: 'Detox Progress',
    note: 'Adaptive digital detox plans and interventions will be implemented in a future phase.',
  },
  {
    title: 'Gamification',
    note: 'XP, streaks, badges, and challenges will be implemented in a future phase.',
  },
  {
    title: 'Career Recommendations',
    note: 'AI-assisted career guidance will be integrated via Spring Boot and FastAPI later.',
  },
  {
    title: 'Learning Roadmaps',
    note: 'Personalized learning roadmaps and milestones will be implemented in a future phase.',
  },
];

export function DashboardPage() {
  return (
    <div className="dashboard-page">
      <p className="badge">Placeholder — Authentication & Live Data Pending</p>
      <h1>User Dashboard</h1>
      <p>
        This layout verifies nested dashboard routing. All sections below are development
        placeholders.
      </p>
      <div className="card-grid">
        {DASHBOARD_SECTIONS.map((section) => (
          <section key={section.title} className="placeholder-card">
            <h2>{section.title}</h2>
            <p>{section.note}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

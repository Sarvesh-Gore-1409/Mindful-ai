const sections = [
  ['User management', 'Preview account and role management workflows.'],
  ['System analytics', 'Preview aggregate system usage and service health.'],
  ['Detox content management', 'Preview tapering stages and educational prompts.'],
  ['Offline activity management', 'Preview the catalog of offline activities.'],
  ['Career roadmap management', 'Preview learning tracks and milestones.'],
  ['Gamification configuration', 'Preview rewards and achievement definitions.'],
  ['Audit logs', 'Preview the structure of administrative audit events.'],
  ['System settings', 'Preview application configuration categories.'],
] as const;

export function AdminPage() {
  return (
    <div className="stack">
      <h1>Admin dashboard</h1>
      <p>Development preview. Administrative actions are disabled.</p>
      <div className="card-grid">
        {sections.map(([title, description]) => (
          <details className="panel stack" key={title}>
            <summary>{title}</summary>
            <p>{description}</p>
            <button className="btn-secondary" disabled>
              Manage {title.toLowerCase()}
            </button>
          </details>
        ))}
      </div>
    </div>
  );
}

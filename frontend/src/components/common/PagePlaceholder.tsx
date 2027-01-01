interface PagePlaceholderProps {
  title: string;
  description: string;
  plannedPhase?: string;
}

export function PagePlaceholder({
  title,
  description,
  plannedPhase = 'Planned for a future development phase',
}: PagePlaceholderProps) {
  return (
    <section aria-labelledby="placeholder-heading" className="placeholder-card">
      <p className="badge">{plannedPhase}</p>
      <h1 id="placeholder-heading">{title}</h1>
      <p>{description}</p>
    </section>
  );
}

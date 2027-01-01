interface EmptyStateProps {
  title: string;
  description: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <section className="status-block" aria-label={title}>
      <h3>{title}</h3>
      <p>{description}</p>
    </section>
  );
}

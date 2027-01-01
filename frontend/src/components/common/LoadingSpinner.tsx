interface LoadingSpinnerProps {
  label?: string;
}

export function LoadingSpinner({ label = 'Loading...' }: LoadingSpinnerProps) {
  return (
    <div role="status" aria-live="polite" className="status-block">
      <span>{label}</span>
    </div>
  );
}

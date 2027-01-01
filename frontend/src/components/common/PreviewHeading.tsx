import type { ReactNode } from 'react';
import { useHydratedAccount } from '@/features/auth/dashboard-access';

export function PreviewHeading({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  const signedIn = useHydratedAccount((state) => Boolean(state.email));
  return (
    <header className="feature-heading">
      <p className="eyebrow">{eyebrow ?? (signedIn ? 'Your account' : 'Interactive preview')}</p>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

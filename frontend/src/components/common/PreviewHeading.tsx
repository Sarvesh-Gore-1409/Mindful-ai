import type { ReactNode } from 'react';

export function PreviewHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="feature-heading">
      <p className="eyebrow">Interactive preview</p>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

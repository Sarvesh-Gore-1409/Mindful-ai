import type { ReactNode } from 'react';
import '@/features/genz/mochi/routine.css';

export function StudyVideoCard({
  title,
  thumbnail,
  metadata,
  children,
}: {
  title: string;
  thumbnail: string;
  metadata: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="routine-video">
      <img
        src={thumbnail}
        width={160}
        height={90}
        loading="lazy"
        referrerPolicy="no-referrer"
        alt=""
      />
      <div className="stack">
        <strong>{title}</strong>
        <small>{metadata}</small>
        {children}
      </div>
    </article>
  );
}

import { MotionConfig } from 'motion/react';
import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';
import type { ReactNode } from 'react';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@/pages/landing/landing.css';

export function PeachBrand({ href = '/' }: { href?: string }) {
  return (
    <Link to={href} className="landing-brand">
      <span>
        <Sprout size={22} aria-hidden="true" />
      </span>{' '}
      MindfulStep <b>AI</b>
    </Link>
  );
}

export function PeachTheme({
  children,
  className = '',
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={className ? 'peach-landing ' + className : 'peach-landing'} id={id}>
        {children}
      </div>
    </MotionConfig>
  );
}

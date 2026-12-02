import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

const MentorScene = lazy(() =>
  import('./MentorScene').then((module) => ({ default: module.MentorScene })),
);
const center = { x: 0, y: 0 };
export const mentorImage = import.meta.env.BASE_URL + 'landing-mentor.webp';

class PortraitFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function MentorPortrait({
  source,
  greeting = false,
}: {
  source: string;
  greeting?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [interactive, setInteractive] = useState(false);
  const [pointer, setPointer] = useState(center);

  return (
    <div
      className="landing-portrait"
      onPointerEnter={(event) => {
        if (
          event.pointerType === 'mouse' &&
          !prefersReducedMotion &&
          typeof WebGL2RenderingContext !== 'undefined'
        )
          setInteractive(true);
      }}
      onPointerMove={(event) => {
        if (!interactive || prefersReducedMotion) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        setPointer({
          x: (event.clientX - bounds.left) / bounds.width - 0.5,
          y: (event.clientY - bounds.top) / bounds.height - 0.5,
        });
      }}
      onPointerLeave={() => setPointer(center)}
    >
      <img
        src={source}
        className={greeting ? 'auth-portrait-greeting' : undefined}
        alt="A smiling mentor in a peach cardigan welcomes you from her desk"
        fetchPriority="high"
        width="1000"
        height="1000"
      />
      {interactive && !prefersReducedMotion && (
        <PortraitFallback>
          <Suspense fallback={null}>
            <MentorScene source={source} pointer={pointer} />
          </Suspense>
        </PortraitFallback>
      )}
    </div>
  );
}

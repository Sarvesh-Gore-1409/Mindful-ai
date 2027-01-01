import { motion, useInView, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { mentorImage } from '@/pages/landing/MentorPortrait';
import { Robot } from './Robot';
import { avatarLabels, type AvatarState, type Journey } from './journey';

const pose = {
  idle: { y: [0, -3, 0] },
  greeting: { y: [8, -4, 0], rotate: [-3, 2, 0] },
  listening: { rotate: [0, 2, 0] },
  thinking: { rotate: -2, y: -3 },
  speaking: { y: [0, -2, 0], rotate: [0, 1, 0] },
  explaining: { y: [4, -2, 0] },
  encouraging: { scale: [1, 1.03, 1] },
  celebrating: { y: [0, -7, 0], scale: [1, 1.04, 1] },
  error: { y: 0, rotate: 0 },
  resting: { y: 0, rotate: 0 },
  playing: { y: [0, -4, 0], rotate: [0, -2, 0] },
};
export function Avatar({
  state,
  appearance,
}: {
  state: AvatarState;
  appearance: Journey['appearance'];
}) {
  const [failedSource, setFailedSource] = useState<string>();
  const art = useRef<HTMLDivElement>(null);
  const inView = useInView(art);
  const reduce = useReducedMotion();
  const image =
    appearance === 'campus' ? import.meta.env.BASE_URL + 'landing-student.webp' : mentorImage;
  if (appearance === 'robot') {
    return (
      <div className="genz-avatar" data-state={state}>
        <div className="buddy-avatar-stage">
          <Robot state={state} />
        </div>
        <span className="genz-avatar-label">
          <Sparkles size={15} aria-hidden="true" /> Mochi · {avatarLabels[state]}
        </span>
      </div>
    );
  }
  return (
    <div className="genz-avatar" ref={art} data-state={state}>
      <div className="genz-avatar-art">
        {failedSource === image ? (
          <div className="genz-avatar-fallback" role="img" aria-label="Mentor portrait unavailable">
            M
          </div>
        ) : (
          <motion.img
            key={appearance ?? 'peach'}
            src={image}
            onError={() => setFailedSource(image)}
            width={650}
            height={650}
            alt="Your illustrated MindfulStep mentor"
            initial={false}
            animate={{ y: 0, scale: 1, rotate: 0, ...(!reduce && inView ? pose[state] : {}) }}
            transition={{
              duration: state === 'idle' ? 2.8 : state === 'speaking' ? 0.65 : 0.45,
              ease: 'easeOut',
              repeat:
                !reduce && inView && (state === 'idle' || state === 'speaking') ? Infinity : 0,
            }}
          />
        )}
      </div>
      <span className="genz-avatar-label">
        <Sparkles size={15} aria-hidden="true" /> Mochi · {avatarLabels[state]}
      </span>
    </div>
  );
}

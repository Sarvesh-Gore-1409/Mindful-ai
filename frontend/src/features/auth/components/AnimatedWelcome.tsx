import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, CalendarDays, Clock3, Compass, Sprout, Trophy } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MentorPortrait, mentorImage } from '@/pages/landing/MentorPortrait';

const messages = [
  'Hi there! Ready to make today a little more meaningful?',
  'Small steps can lead to meaningful progress.',
  'Let’s make today a little more purposeful.',
  'Your next learning adventure is waiting.',
  'Discover what you enjoy and build on it.',
];

export function AnimatedWelcome({
  title,
  description,
  rotate = false,
  illustration,
}: {
  title: ReactNode;
  description: string;
  rotate?: boolean;
  illustration?: string;
}) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduced || !rotate || paused) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible')
        setIndex((current) => (current + 1) % messages.length);
    }, 8500);
    return () => window.clearInterval(interval);
  }, [paused, reduced, rotate]);

  return (
    <aside className="auth-welcome" aria-label="MindfulStep companion">
      <div className="auth-welcome-copy">
        <p className="landing-kicker">
          <Sprout size={16} aria-hidden="true" /> Your Journey to Meaningful Growth.
        </p>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="auth-mentor-art">
        {illustration ? (
          <div className="landing-portrait">
            <img
              className="auth-portrait-greeting"
              src={import.meta.env.BASE_URL + illustration}
              alt=""
              width="640"
              height="640"
            />
          </div>
        ) : (
          <MentorPortrait source={mentorImage} greeting />
        )}
        {[CalendarDays, BookOpen, Compass, Clock3, Trophy, Sprout].map((Icon, i) => (
          <span key={i} className={'auth-float auth-float-' + i} aria-hidden="true">
            <Icon size={21} strokeWidth={1.65} />
          </span>
        ))}
      </div>
      {rotate && (
        <div className="auth-speech">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={index}
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {messages[index]}
            </motion.p>
          </AnimatePresence>
          {!reduced && (
            <button className="auth-text-button" type="button" onClick={() => setPaused(!paused)}>
              {paused ? 'Resume messages' : 'Pause messages'}
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

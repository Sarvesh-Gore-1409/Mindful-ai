import { useId } from 'react';
import type { MochiPose, UserAvatar } from './conversation';

export function MochiAvatar({ pose = 'idle' }: { pose?: MochiPose }) {
  const shade = useId();
  return (
    <span className="mochi-avatar mochi-avatar-robot" data-pose={pose} aria-hidden="true">
      <svg viewBox="0 0 96 96" fill="none" focusable="false">
        <defs>
          <linearGradient id={shade} x1="24" y1="13" x2="70" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--mochi-highlight)" />
            <stop offset="1" stopColor="var(--mochi-shell)" />
          </linearGradient>
        </defs>
        <ellipse cx="48" cy="84" rx="29" ry="5" fill="var(--mochi-soft-shadow)" />
        <g className="mochi-figure">
          <g className="mochi-antenna" stroke="var(--mochi-outline)" strokeWidth="2.3">
            <path d="M48 27V15" strokeLinecap="round" />
            <circle cx="48" cy="11" r="4" fill="var(--mochi-shell)" />
          </g>
          <path
            d="M33 58c-6 0-12 5-11 12 0 3 3 3 5 1l8-7"
            fill="var(--mochi-shell)"
            stroke="var(--mochi-outline)"
            strokeWidth="2"
          />
          <path
            className="mochi-arm"
            d="M63 61c4 1 8-3 9-9 1-3 5-3 6 0 1 7-5 15-13 17"
            fill="var(--mochi-shell)"
            stroke="var(--mochi-outline)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect
            x="32"
            y="55"
            width="32"
            height="26"
            rx="13"
            fill={'url(#' + shade + ')'}
            stroke="var(--mochi-outline)"
            strokeWidth="2"
          />
          <path
            d="M48 63c1.4 4 3.2 6 7 7-3.8 1.2-5.6 3-7 7-1.3-4-3-5.8-7-7 4-1 5.7-3 7-7Z"
            fill="var(--mochi-accent)"
          />
          <ellipse
            cx="23"
            cy="43"
            rx="8"
            ry="12"
            fill="var(--mochi-shell)"
            stroke="var(--mochi-outline)"
            strokeWidth="1.8"
          />
          <ellipse
            cx="73"
            cy="43"
            rx="8"
            ry="12"
            fill="var(--mochi-shell)"
            stroke="var(--mochi-outline)"
            strokeWidth="1.8"
          />
          <path
            d="M21 42c0-15 10-22 27-22s27 7 27 22-11 23-27 23-27-8-27-23Z"
            fill={'url(#' + shade + ')'}
            stroke="var(--mochi-outline)"
            strokeWidth="2.4"
          />
          <rect x="28" y="28" width="40" height="30" rx="14" fill="var(--mochi-screen)" />
          <g
            className="mochi-eyes"
            stroke="var(--mochi-highlight)"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M35 43q4-6 8 0m10 0q4-6 8 0" />
          </g>
          <path
            className="mochi-smile"
            d="M44 48q4 4 8 0"
            stroke="var(--mochi-shell)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
        <path
          className="mochi-star"
          d="M84 17c1 4 2 5 6 6-4 1-5 2-6 6-1-4-2-5-6-6 4-1 5-2 6-6Z"
          fill="var(--mochi-accent)"
        />
      </svg>
    </span>
  );
}

export function LearnerAvatar({ variant, wave = false }: { variant: UserAvatar; wave?: boolean }) {
  return (
    <span
      className="mochi-avatar mochi-learner"
      data-avatar={variant}
      data-wave={wave}
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 96" fill="none" focusable="false">
        <ellipse cx="48" cy="85" rx="30" ry="5" fill="var(--mochi-soft-shadow)" />
        <path
          className="mochi-learner-hand"
          d="M33 67c-9-2-15-8-20-17l-4-7c-1-2 2-4 4-2l6 7-3-10c-1-3 2-4 4-1l5 9 1-5c1-3 4-2 4 1l-1 11 7 6"
          fill="var(--mochi-skin)"
          stroke="var(--mochi-screen)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M29 66c3-10 14-16 23-16 10 0 22 5 27 15l-9 6-2 11H35l-1-10Z"
          fill="var(--mochi-shirt)"
          stroke="var(--mochi-screen)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M53 64l2.1 4.9 5.4.5-4.2 3.5 1.2 5.4-4.5-2.9-4.5 2.9 1.2-5.4-4.2-3.5 5.4-.5Z"
          fill="var(--mochi-highlight)"
        />
        <path
          d="M36 37c-1-14 6-23 17-23s20 8 19 23c0 12-8 22-18 22-9 0-17-8-18-22Z"
          fill="var(--mochi-skin)"
          stroke="var(--mochi-screen)"
          strokeWidth="2.3"
        />
        <path
          d="M37 40c-6-8-6-17 2-24 9-8 24-8 33 1 5 6 5 13 0 21l-5-13c-2 7-5 9-9 11l1-9c-7 7-15 11-22 13Z"
          fill="var(--mochi-screen)"
        />
        {variant === 'sprout' && (
          <path
            d="M55 16C53 9 48 6 43 8c1 5 5 8 12 8Zm0 0c2-6 6-8 11-7-1 5-5 7-11 7Z"
            fill="var(--mochi-shirt)"
          />
        )}
        {variant !== 'sprout' && (
          <path
            d={
              variant === 'star' ? 'M69 15l2 5 5 1-4 3 1 5-4-3-5 3 1-5-4-3 6-1Z' : 'M67 15h12v7H67z'
            }
            fill="var(--mochi-highlight)"
          />
        )}
        <path
          d="M43 41q3-4 6 0m10 0q3-4 6 0m-16 5q5 8 11 0"
          stroke="var(--mochi-screen)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path d="M35 82h33" stroke="var(--mochi-screen)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

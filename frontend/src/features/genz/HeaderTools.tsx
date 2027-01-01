import { NavLink, Link } from 'react-router-dom';
import { Bell, Moon, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useBuddyAudio, useQuietMode } from './audio';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, getScheduleStatus, planSchema } from '@/features/workspace/timetable';
import './nextDashboard.css';
import { useRewards } from '@/store/gamification-preview.store';
import { useGenZWorkspace } from './useGenZWorkspace';

const dateStyle = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function GenZHeader() {
  const { profile, journey } = useGenZWorkspace();
  const voice = useBuddyAudio((state) => state.voice);
  const preference = useBuddyAudio((state) => state.quietPreference);
  const quiet = useQuietMode();
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const schedule = plan.present ? getScheduleStatus(plan.value) : undefined;
  const next = schedule?.next;
  const level = useRewards((state) => 1 + Math.floor(state.points / 100));
  const name = profile.previewName ?? 'Your space';
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
  return (
    <div className="genz-account-bar">
      <span className="genz-experience">
        <Sparkles size={14} aria-hidden="true" /> Gen Z
      </span>
      <span className="genz-experience">Level {level}</span>
      <button
        type="button"
        className="genz-icon-link"
        aria-label="Companion voice"
        aria-pressed={voice}
        onClick={() => {
          if (voice) window.speechSynthesis?.cancel();
          useBuddyAudio.setState({ voice: !voice });
        }}
      >
        {voice ? (
          <Volume2 size={16} aria-hidden="true" />
        ) : (
          <VolumeX size={16} aria-hidden="true" />
        )}
      </button>
      <label className="genz-quiet-switch" title={quiet ? 'Quiet mode is active' : 'Quiet mode'}>
        <Moon size={16} aria-hidden="true" />
        <select
          aria-label="Quiet mode"
          value={preference}
          onChange={(event) => {
            const mode = event.target.value;
            if (mode === 'auto' || mode === 'quiet' || mode === 'standard')
              useBuddyAudio.setState({ quietPreference: mode });
          }}
        >
          <option value="auto">Quiet: auto</option>
          <option value="quiet">Quiet: on</option>
          <option value="standard">Quiet: off</option>
        </select>
      </label>
      {schedule?.current && (
        <span className="genz-header-current" title={schedule.current.label}>
          {schedule.current.label}
        </span>
      )}
      <time className="genz-header-date">{dateStyle.format(new Date())}</time>
      <Link className="genz-icon-link" to="/dashboard/assistant" aria-label="Open AI companion">
        <Sparkles size={17} aria-hidden="true" />
      </Link>
      <details className="genz-menu">
        <summary className="genz-icon-link" aria-label="Notifications">
          <Bell size={18} aria-hidden="true" />
        </summary>
        <div className="genz-popover stack">
          <h2>Notifications</h2>
          {schedule?.current && <p>In progress · {schedule.current.label}</p>}
          {next && (
            <p>
              Up next · {next.start} {next.label}
            </p>
          )}
          <p>
            {journey.paused
              ? 'Your setup is paused.'
              : journey.approved
                ? 'You’re all caught up.'
                : 'Your personal setup is ready when you are.'}
          </p>
          <Link to="/dashboard/assistant">Open companion</Link>
        </div>
      </details>
      <details className="genz-menu">
        <summary className="genz-user" aria-label={'Account menu for ' + name}>
          {initials}
        </summary>
        <div className="genz-popover stack">
          <strong>{name}</strong>
          <NavLink to="/dashboard/profile">My profile</NavLink>
          <NavLink to="/dashboard/settings">Settings</NavLink>
          <NavLink to="/dashboard/privacy">Privacy</NavLink>
        </div>
      </details>
    </div>
  );
}

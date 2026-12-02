import { NavLink, Link } from 'react-router-dom';
import { Bell, Sparkles } from 'lucide-react';
import { useGenZWorkspace } from './useGenZWorkspace';

const dateStyle = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function GenZHeader() {
  const { profile, journey } = useGenZWorkspace();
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

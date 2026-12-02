import { Bell, Menu, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { env } from '@/config/env';
import { experiences, useProfile } from '@/store/onboarding-preview.store';
import { ThemeSelector } from './ThemeSelector';

interface HeaderProps {
  onToggleSidebar?: (trigger: HTMLElement) => void;
  showSidebarToggle?: boolean;
  sidebarExpanded?: boolean;
}

export function Header({
  onToggleSidebar,
  showSidebarToggle = false,
  sidebarExpanded,
}: HeaderProps) {
  const cohort = useProfile((state) => state.profile.cohort);
  return (
    <header className="site-header glass">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="header-inner">
        <div className="header-brand">
          {showSidebarToggle && onToggleSidebar && (
            <button
              type="button"
              onClick={(event) => onToggleSidebar(event.currentTarget)}
              aria-label="Toggle navigation sidebar"
              aria-expanded={sidebarExpanded}
              className="nav-toggle"
            >
              <Menu aria-hidden="true" />
            </button>
          )}
          <Link to="/" className="brand-link">
            <img src={import.meta.env.BASE_URL + 'favicon.svg'} width="32" height="32" alt="" />{' '}
            {env.appName}
          </Link>
        </div>
        {showSidebarToggle ? (
          <div className="header-context">
            <span>{experiences[cohort]}</span>
            <time>
              {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date())}
            </time>
          </div>
        ) : (
          <nav aria-label="Primary navigation" className="header-nav">
            <Link to="/">Home</Link>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </nav>
        )}
        <div className="header-tools">
          <ThemeSelector />
          {showSidebarToggle && (
            <>
              <span
                className="icon-placeholder"
                role="img"
                aria-label="Notifications preview"
                title="Notifications preview"
              >
                <Bell aria-hidden="true" />
              </span>
              <span
                className="icon-placeholder"
                role="img"
                aria-label="Guest profile preview"
                title="Guest profile preview"
              >
                <UserRound aria-hidden="true" />
              </span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

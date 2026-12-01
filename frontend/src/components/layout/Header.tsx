import { Link } from 'react-router-dom';
import { env } from '@/config/env';

interface HeaderProps {
  onToggleSidebar?: () => void;
  showSidebarToggle?: boolean;
}

export function Header({ onToggleSidebar, showSidebarToggle = false }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-brand">
          {showSidebarToggle && onToggleSidebar ? (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle navigation sidebar"
              className="nav-toggle"
            >
              Menu
            </button>
          ) : null}
          <Link to="/" className="brand-link">
            {env.appName}
          </Link>
        </div>
        <nav aria-label="Primary navigation" className="header-nav">
          <Link to="/">Home</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
        </nav>
      </div>
    </header>
  );
}

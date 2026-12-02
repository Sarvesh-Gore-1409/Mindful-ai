import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CircleCheck, CircleHelp, LoaderCircle, Menu } from 'lucide-react';
import { PeachBrand, PeachTheme } from '@/components/layout/PeachPublic';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import '../auth.css';

const links = [
  ['Home', '#home'],
  ['About Us', '#about'],
  ['Features', '#features'],
  ['Contact Us', '#contact'],
];

function AuthNavbar() {
  return (
    <header className="landing-header">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <nav className="landing-nav" aria-label="Primary navigation">
        <PeachBrand />
        <div className="landing-nav-links">
          {links.map(([label, hash]) => (
            <Link key={hash} to={'/' + hash}>
              {label}
            </Link>
          ))}
        </div>
        <div className="landing-nav-actions">
          <Link to="/">
            <ArrowLeft size={14} aria-hidden="true" /> Back to Home
          </Link>
          <Link to="/onboarding/experience" className="landing-btn">
            Create Account <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <details
          className="landing-mobile"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a'))
              event.currentTarget.open = false;
          }}
        >
          <summary>
            <Menu aria-hidden="true" />
            <span className="sr-only">Open navigation</span>
          </summary>
          <div>
            {links.map(([label, hash]) => (
              <Link key={hash} to={'/' + hash}>
                {label}
              </Link>
            ))}
            <Link to="/">Back to Home</Link>
            <Link to="/onboarding/experience">Create Account</Link>
          </div>
        </details>
      </nav>
    </header>
  );
}

function AuthServiceStatus() {
  const health = useBackendHealth(true);
  const status = health.isFetching
    ? 'Checking service connection'
    : health.isSuccess
      ? 'Spring Boot service online'
      : 'Service connection unavailable';
  const Icon = health.isFetching ? LoaderCircle : health.isSuccess ? CircleCheck : CircleHelp;
  return (
    <div className="auth-service">
      <span role="status">
        <Icon size={16} aria-hidden="true" /> {status}
      </span>
      {health.isError && (
        <button type="button" className="landing-chip" onClick={() => void health.refetch()}>
          Retry connection
        </button>
      )}
    </div>
  );
}

export function AuthLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return (
    <PeachTheme className="auth-shell">
      <AuthNavbar />
      <main className="landing-wrap auth-main" id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="landing-wrap auth-footer">
        <p>MindfulStep AI · Account and onboarding</p>
        <AuthServiceStatus />
      </footer>
    </PeachTheme>
  );
}

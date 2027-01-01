import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section aria-labelledby="not-found-title" className="placeholder-card">
      <h1 id="not-found-title">404 — Page Not Found</h1>
      <p>The page you requested does not exist.</p>
      <Link to="/" className="btn-primary">
        Return Home
      </Link>
    </section>
  );
}

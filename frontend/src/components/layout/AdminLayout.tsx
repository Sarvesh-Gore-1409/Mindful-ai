import { Link, Outlet } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { SessionActions } from '@/features/auth/components/SessionActions';

export function AdminLayout() {
  return (
    <div className="app-shell">
      <Header tools={<SessionActions />} />
      <main className="page-container stack" id="main-content" tabIndex={-1}>
        <nav aria-label="Admin navigation" className="sub-nav">
          <Link to="/admin">Admin Overview</Link>
          <Link to="/dashboard">Back to User Dashboard</Link>
        </nav>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

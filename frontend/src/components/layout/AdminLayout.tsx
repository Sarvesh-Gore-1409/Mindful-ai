import { Link, Outlet } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';

export function AdminLayout() {
  return (
    <div className="app-shell">
      <Header />
      <main className="page-container stack" id="main-content" tabIndex={-1}>
        <p className="badge">Admin development preview</p>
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

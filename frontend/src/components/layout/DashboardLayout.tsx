import { Outlet } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { useUIStore } from '@/store/ui.store';

export function DashboardLayout() {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);

  return (
    <div className="app-shell">
      <Header showSidebarToggle onToggleSidebar={toggleSidebar} />
      <div className="dashboard-body">
        {sidebarOpen ? <Sidebar /> : null}
        <main className="page-container">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}

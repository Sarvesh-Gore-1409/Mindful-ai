import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { useUIStore } from '@/store/ui.store';
import { InterventionOverlay } from '@/features/intervention/InterventionOverlay';
import { PreviewDialog } from '@/features/intervention/PreviewDialog';
import { usePreviewClocks } from '@/hooks/usePreviewClocks';

const mobileQuery = '(max-width: 900px)';

export function DashboardLayout() {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const [mobile, setMobile] = useState(() => window.matchMedia?.(mobileQuery).matches ?? false);
  const [drawer, setDrawer] = useState(false);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const main = useRef<HTMLElement>(null);
  usePreviewClocks();
  useEffect(() => {
    const media = window.matchMedia?.(mobileQuery);
    const sync = (event: MediaQueryListEvent) => {
      setMobile(event.matches);
      if (!event.matches) setDrawer(false);
    };
    media?.addEventListener('change', sync);
    return () => media?.removeEventListener('change', sync);
  }, []);

  return (
    <div className="app-shell">
      <Header
        showSidebarToggle
        sidebarExpanded={mobile ? drawer : sidebarOpen}
        onToggleSidebar={(button) => {
          if (mobile) {
            setTrigger(button);
            setDrawer(!drawer);
          } else toggleSidebar();
        }}
      />
      <div className="dashboard-body">
        {sidebarOpen && !mobile && <Sidebar />}
        {drawer && mobile && (
          <PreviewDialog
            title="Dashboard menu"
            description="Choose a dashboard section."
            onClose={() => setDrawer(false)}
            returnFocus={trigger}
            drawer
          >
            <Sidebar
              onNavigate={() => {
                setDrawer(false);
                window.requestAnimationFrame(() => main.current?.focus());
              }}
            />
          </PreviewDialog>
        )}
        <main className="page-container" id="main-content" tabIndex={-1} ref={main}>
          <Outlet />
        </main>
      </div>
      <Footer />
      <InterventionOverlay />
    </div>
  );
}

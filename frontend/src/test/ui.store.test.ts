import { beforeEach, describe, expect, it } from 'vitest';
import { useUIStore } from '@/store/ui.store';

describe('useUIStore', () => {
  beforeEach(() => {
    useUIStore.setState({ sidebarOpen: true });
  });

  it('initializes with sidebarOpen true', () => {
    expect(useUIStore.getState().sidebarOpen).toBe(true);
  });

  it('updates sidebarOpen via setSidebarOpen', () => {
    useUIStore.getState().setSidebarOpen(false);
    expect(useUIStore.getState().sidebarOpen).toBe(false);
  });

  it('toggles sidebarOpen via toggleSidebar', () => {
    useUIStore.getState().toggleSidebar();
    expect(useUIStore.getState().sidebarOpen).toBe(false);

    useUIStore.getState().toggleSidebar();
    expect(useUIStore.getState().sidebarOpen).toBe(true);
  });
});

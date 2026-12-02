import { useEffect } from 'react';
import { useFocus } from '@/store/focus-preview.store';
import { useWellness } from '@/store/wellness-preview.store';

export function usePreviewClocks() {
  const focusDeadline = useFocus((state) => state.deadline);
  const breakDeadline = useWellness((state) => state.breakDeadline);

  useEffect(() => {
    if (focusDeadline === null && breakDeadline === null) return;
    const sync = () => {
      useFocus.getState().tick();
      useWellness.getState().tickBreak();
    };
    sync();
    const timer = window.setInterval(sync, 250);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [focusDeadline, breakDeadline]);
}

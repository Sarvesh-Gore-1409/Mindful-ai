import { useEffect, useState } from 'react';
import { applyTheme, readTheme, themeKey, type Theme } from '@/lib/theme';

export function ThemeSelector() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    const sync = () => applyTheme(theme);
    sync();
    if (theme === 'system') media?.addEventListener('change', sync);
    return () => media?.removeEventListener('change', sync);
  }, [theme]);

  return (
    <label className="theme-picker">
      <span className="sr-only">Color theme</span>
      <select
        value={theme}
        onChange={(event) => {
          const next = event.target.value as Theme;
          setTheme(next);
          applyTheme(next);
          try {
            localStorage.setItem(themeKey, next);
          } catch {
            /* Optional preference. */
          }
        }}
      >
        <option value="dark">Dark theme</option>
        <option value="light">Light theme</option>
        <option value="system">System theme</option>
      </select>
    </label>
  );
}

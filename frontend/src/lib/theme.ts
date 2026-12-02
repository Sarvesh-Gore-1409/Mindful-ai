export const themeKey = 'mindfulstep-theme';
export type Theme = 'dark' | 'light' | 'system';

export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(themeKey);
    if (value === 'light' || value === 'system') return value;
  } catch {
    // Theme still works when storage is disabled.
  }
  return 'dark';
}

export function applyTheme(theme: Theme) {
  const light =
    theme === 'light' ||
    (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: light)').matches);
  document.documentElement.classList.toggle('dark', !light);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
}

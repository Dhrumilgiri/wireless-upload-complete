// Light/dark theme: the choice is saved in localStorage; on a first visit the
// operating system's prefers-color-scheme decides. index.html applies the same
// rule before React loads, so a reload never flashes the wrong theme.

export const THEME_STORAGE_KEY = 'wirelessupload-theme';

const THEME_COLORS = { light: '#e0f2fe', dark: '#0b1120' };

export function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); fall through.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Not fatal: the theme still applies for this visit.
  }
}

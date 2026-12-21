import type { Theme } from '../stores/ui';

/** DevTools reports 'dark' or 'default' (light). */
export function currentTheme(): Theme {
  return chrome.devtools.panels.themeName === 'dark' ? 'dark' : 'light';
}

export function onThemeChange(cb: (t: Theme) => void): void {
  chrome.devtools.panels.setThemeChangeHandler((name) => cb(name === 'dark' ? 'dark' : 'light'));
}

/** Fires when the inspected tab navigates, so the panel can reload its data. */
export function onNavigated(cb: () => void): () => void {
  chrome.devtools.network.onNavigated.addListener(cb);
  return () => chrome.devtools.network.onNavigated.removeListener(cb);
}

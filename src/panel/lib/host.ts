// Where the panel is running: the DevTools tab, or a window or browser tab opened from
// the toolbar icon (panel.html?tabId=…&view=…). chrome.devtools only exists in the first.
import type { Theme } from '../stores/ui';
import { readTarget } from './launch';

export const inDevtools = Boolean(chrome.devtools?.inspectedWindow);

const target = readTarget(location.search);

export const inspectedTabId = inDevtools ? chrome.devtools.inspectedWindow.tabId : target.tabId;

/** The section picked in the popup, if any. */
export const startSection = inDevtools ? null : target.section;

const systemDark = () => matchMedia('(prefers-color-scheme: dark)');

/** DevTools reports 'dark' or 'default' (light). Outside it, follow the system. */
export function currentTheme(): Theme {
  const dark = inDevtools ? chrome.devtools.panels.themeName === 'dark' : systemDark().matches;
  return dark ? 'dark' : 'light';
}

export function onThemeChange(cb: (t: Theme) => void): void {
  if (inDevtools) chrome.devtools.panels.setThemeChangeHandler((name) => cb(name === 'dark' ? 'dark' : 'light'));
  else systemDark().addEventListener('change', (e) => cb(e.matches ? 'dark' : 'light'));
}

/** Fires when the inspected tab navigates, so the panel can reload its data. */
export function onNavigated(cb: () => void): () => void {
  if (inDevtools) {
    chrome.devtools.network.onNavigated.addListener(cb);
    return () => chrome.devtools.network.onNavigated.removeListener(cb);
  }
  const h = (tabId: number, info: { status?: string }) => { if (tabId === inspectedTabId && info.status === 'complete') cb(); };
  chrome.tabs.onUpdated.addListener(h);
  return () => chrome.tabs.onUpdated.removeListener(h);
}

/** Fires when the inspected tab is closed, or was already gone. DevTools closes with its tab, so never there. */
export function onTabGone(cb: () => void): () => void {
  if (inDevtools) return () => {};
  const h = (tabId: number) => { if (tabId === inspectedTabId) cb(); };
  chrome.tabs.onRemoved.addListener(h);
  if (Number.isNaN(inspectedTabId)) cb();
  else chrome.tabs.get(inspectedTabId).catch(cb);
  return () => chrome.tabs.onRemoved.removeListener(h);
}

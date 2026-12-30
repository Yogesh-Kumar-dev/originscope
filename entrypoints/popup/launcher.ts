// What the popup needs from Chrome: which tab it is on, what that page stores, and opening the full view.
import { countEntries } from '../../src/panel/page-fns';
import { panelPath, readTarget, type Section } from '../../src/panel/lib/launch';

export type Mode = 'window' | 'tab';
export type Page = { tab: chrome.tabs.Tab & { id: number }; label: string; counts: Record<Section, number | null> };

/** The current page and its counts, or null where Chrome does not let extensions in. */
export async function readPage(): Promise<Page | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return null;
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: countEntries });
    if (!res?.result) return null;
    const { origin, href, local, session, databases } = res.result;
    const cookies = /^https?:/.test(href) ? (await chrome.cookies.getAll({ url: href })).length : null;
    return { tab: tab as Page['tab'], label: origin === 'null' ? href : origin, counts: { local, session, idb: databases, cookies } };
  } catch {
    return null; // chrome:// pages, the Web Store, other extensions
  }
}

/** Shows the full view for this tab. One that is already open is focused instead of opening a second. */
export async function openFullView(tab: Page['tab'], section: Section, mode: Mode): Promise<void> {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB' as chrome.runtime.ContextType] });
  const open = contexts.find((c) => {
    const url = c.documentUrl ? new URL(c.documentUrl) : null;
    return url?.pathname === '/panel.html' && readTarget(url.search).tabId === tab.id;
  });
  if (open) {
    await chrome.runtime.sendMessage({ type: 'originscope:show', tabId: tab.id, section }).catch(() => {});
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
    return;
  }
  const url = chrome.runtime.getURL(panelPath(tab.id, section));
  if (mode === 'window') await chrome.windows.create({ url, type: 'popup', width: 1200, height: 760 });
  else await chrome.tabs.create({ url, index: tab.index + 1, openerTabId: tab.id });
}

const KEY = 'openIn';
export const savedMode = (): Mode => (localStorage.getItem(KEY) === 'tab' ? 'tab' : 'window');
export const saveMode = (m: Mode) => localStorage.setItem(KEY, m);

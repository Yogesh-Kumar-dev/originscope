// The panel's only door to the inspected page. UI code calls these functions
// and never touches chrome.scripting directly, so the calls stay in one place.

import type { Area, FrameStorage, IdbDatabase, IdbRecord, SiteInfo, Tagged } from '../shared/types';
import { inspectedTabId } from './lib/host';
import { isSection, type Section } from './lib/launch';
import { idbCall } from './page-idb';
import { clearArea, readStorage, removeItem, setItem, siteInfo } from './page-fns';

/** Read local and session storage from every frame of the inspected tab. */
export async function readAllFrames(tabId = inspectedTabId): Promise<FrameStorage[]> {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: readStorage,
  });
  return results.map((r) => ({
    frameId: r.frameId,
    ...(r.result as Omit<FrameStorage, 'frameId'>),
  }));
}

/** Page facts and non-web-storage data (quota, service workers, caches) for one frame. */
export async function readSiteInfo(frameId: number): Promise<SiteInfo> {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: inspectedTabId, frameIds: [frameId] },
    func: siteInfo,
  });
  if (!res?.result) throw new Error('The frame did not respond.');
  return res.result as SiteInfo;
}

type Result = { ok: true } | { ok: false; error: string };

async function runInFrame<T extends Result>(frameId: number, func: (...a: any[]) => T, args: unknown[]) {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: inspectedTabId, frameIds: [frameId] },
    func,
    args,
  });
  const r = res?.result as Result | undefined;
  if (!r) throw new Error('The frame did not respond.');
  if (!r.ok) throw new Error(r.error);
  return r as Extract<T, { ok: true }>;
}

export const kvSet = async (frameId: number, area: Area, key: string, value: string) => {
  await runInFrame(frameId, setItem, [area, key, value]);
};

export const kvRemove = async (frameId: number, area: Area, key: string) => {
  await runInFrame(frameId, removeItem, [area, key]);
};

export const kvClear = async (frameId: number, area: Area) =>
  (await runInFrame(frameId, clearArea, [area])).entries;

async function idb<T>(frameId: number, req: Record<string, unknown>): Promise<T> {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: inspectedTabId, frameIds: [frameId] },
    func: idbCall,
    args: [req],
  });
  const r = res?.result as ({ ok: true } & T) | { ok: false; error: string } | undefined;
  if (!r) throw new Error('The frame did not respond.');
  if (!r.ok) throw new Error(r.error);
  return r;
}

export const idbList = (f: number) => idb<{ databases: IdbDatabase[] }>(f, { op: 'list' });
export const idbRecords = (f: number, db: string, store: string, offset: number, limit: number) =>
  idb<{ records: IdbRecord[]; total: number }>(f, { op: 'records', db, store, offset, limit });
export const idbPut = (f: number, db: string, store: string, value: Tagged, key?: Tagged) =>
  idb<{ key: Tagged }>(f, { op: 'put', db, store, value, key });
export const idbDelete = (f: number, db: string, store: string, key: Tagged) =>
  idb<object>(f, { op: 'delete', db, store, key });
export const idbClear = (f: number, db: string, store: string) => idb<object>(f, { op: 'clear', db, store });

// ---- Cookies: the panel is an extension page, so it can call chrome.cookies directly ----

export type Cookie = chrome.cookies.Cookie;

/** Cookies the browser would send to this URL, httpOnly ones included. */
export const cookiesGetAll = (url: string) => chrome.cookies.getAll({ url });

/** The URL a cookie belongs to; chrome.cookies.set/remove want one, not a domain. */
export function cookieUrl(c: Pick<Cookie, 'domain' | 'path' | 'secure'>): string {
  return `${c.secure ? 'https' : 'http'}://${c.domain.replace(/^\./, '')}${c.path}`;
}

export type SameSite = 'no_restriction' | 'lax' | 'strict' | 'unspecified';

export type CookieDraft = {
  name: string;
  value: string;
  domain: string; // '' = host-only
  host: string; // host the cookie URL is built from (the page host when domain is empty)
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: SameSite;
  expirationDate?: number; // undefined = session cookie
  storeId?: string;
  partitionKey?: chrome.cookies.CookiePartitionKey;
};

export async function cookieSet(d: CookieDraft): Promise<void> {
  const host = (d.domain || d.host).replace(/^\./, '');
  const c = await chrome.cookies.set({
    url: cookieUrl({ domain: host, path: d.path, secure: d.secure }),
    name: d.name,
    value: d.value,
    ...(d.domain ? { domain: d.domain } : {}),
    path: d.path,
    secure: d.secure,
    httpOnly: d.httpOnly,
    sameSite: d.sameSite as chrome.cookies.SameSiteStatus,
    ...(d.expirationDate !== undefined ? { expirationDate: d.expirationDate } : {}),
    ...(d.storeId ? { storeId: d.storeId } : {}),
    ...(d.partitionKey ? { partitionKey: d.partitionKey } : {}),
  });
  // set() resolves to null when Chrome refuses the cookie (bad domain, Secure rules, size).
  if (!c) throw new Error(chrome.runtime.lastError?.message ?? 'Chrome rejected this cookie.');
}

export async function cookieRemove(c: Cookie): Promise<void> {
  const r = await chrome.cookies.remove({
    url: cookieUrl(c),
    name: c.name,
    storeId: c.storeId,
    ...(c.partitionKey ? { partitionKey: c.partitionKey } : {}),
  });
  if (!r) throw new Error('Cookie not found (it may have already expired).');
}

export function onCookiesChanged(cb: () => void): () => void {
  chrome.cookies.onChanged.addListener(cb);
  return () => chrome.cookies.onChanged.removeListener(cb);
}

// ---- Live mode ----

import { installHooks, installRelay, removeLive } from './page-live';

export const newToken = () => crypto.randomUUID();

/** Best effort per frame: sandboxed or restricted frames refuse injection and are skipped. */
async function injectAll(world: 'MAIN' | 'ISOLATED', func: (...a: any[]) => void, args: unknown[]) {
  try {
    await chrome.scripting.executeScript({ target: { tabId: inspectedTabId, allFrames: true }, world, func, args });
  } catch { /* nothing injectable */ }
}

export async function liveStart(token: string) {
  await injectAll('MAIN', installHooks, [token]);
  await injectAll('ISOLATED', installRelay, [token]);
}

export async function liveStop() {
  await injectAll('MAIN', removeLive, []);
  await injectAll('ISOLATED', removeLive, []);
}

/** Calls cb when an injected frame reports a change. Returns an unsubscribe function. */
export function onLiveChange(token: string, cb: (kind: 'storage' | 'idb') => void): () => void {
  const h = (msg: any, sender: chrome.runtime.MessageSender) => {
    if (sender.id !== chrome.runtime.id || sender.tab?.id !== inspectedTabId) return;
    if (msg?.type !== 'originscope:change' || msg.token !== token) return;
    cb(msg.kind === 'idb' ? 'idb' : 'storage');
  };
  chrome.runtime.onMessage.addListener(h);
  return () => chrome.runtime.onMessage.removeListener(h);
}

/** Fires when the popup asks an already open full view to change section. */
export function onShowSection(cb: (s: Section) => void): () => void {
  const h = (msg: any, sender: chrome.runtime.MessageSender) => {
    // Only the popup may do this; a script in a web page reports that page's address here.
    if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('/popup.html')) return;
    if (msg?.type === 'originscope:show' && msg.tabId === inspectedTabId && isSection(msg.section)) cb(msg.section);
  };
  chrome.runtime.onMessage.addListener(h);
  return () => chrome.runtime.onMessage.removeListener(h);
}

// ---- Clipboard history ----

import { installClipMain, installClipRelay, removeClip } from './page-clip';

export type ClipMessage = { text: string; truncated: boolean; source: 'copy' | 'cut' | 'api'; href: string };

export async function clipStart(token: string) {
  await injectAll('MAIN', installClipMain, [token]);
  await injectAll('ISOLATED', installClipRelay, [token]);
}

export async function clipStop() {
  await injectAll('MAIN', removeClip, []);
  await injectAll('ISOLATED', removeClip, []);
}

export function onClipboard(token: string, cb: (m: ClipMessage) => void): () => void {
  const h = (msg: any, sender: chrome.runtime.MessageSender) => {
    if (sender.id !== chrome.runtime.id || sender.tab?.id !== inspectedTabId) return;
    if (msg?.type !== 'originscope:clip' || msg.token !== token || typeof msg.text !== 'string') return;
    cb({
      text: msg.text.slice(0, 20000), // never trust the size the page claims
      truncated: msg.truncated === true,
      source: msg.source === 'cut' || msg.source === 'api' ? msg.source : 'copy',
      href: typeof msg.href === 'string' ? msg.href : '',
    });
  };
  chrome.runtime.onMessage.addListener(h);
  return () => chrome.runtime.onMessage.removeListener(h);
}

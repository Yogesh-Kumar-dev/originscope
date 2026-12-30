// Functions that run INSIDE the inspected page via chrome.scripting.executeScript.
// executeScript stringifies each function, so every one must be self-contained:
// no imports, no helpers from this file, no variables from outside its body.

export function readStorage() {
  try {
    const dump = (s: Storage): [string, string | null][] =>
      Object.keys(s).map((k) => [k, s.getItem(k)]);
    return {
      origin: location.origin,
      href: location.href,
      local: dump(localStorage),
      session: dump(sessionStorage),
    };
  } catch (e) {
    // Sandboxed or opaque-origin frames throw a SecurityError here.
    return {
      origin: location.origin,
      href: location.href,
      local: [],
      session: [],
      error: String(e),
    };
  }
}

export function setItem(area: 'local' | 'session', key: string, value: string) {
  try {
    (area === 'local' ? localStorage : sessionStorage).setItem(key, value);
    return { ok: true as const };
  } catch (e) {
    // QuotaExceededError or SecurityError
    return { ok: false as const, error: String(e) };
  }
}

export function removeItem(area: 'local' | 'session', key: string) {
  try {
    (area === 'local' ? localStorage : sessionStorage).removeItem(key);
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: String(e) };
  }
}

/** Empties one area and returns what was in it, read at the moment of clearing, for undo. */
export function clearArea(area: 'local' | 'session') {
  try {
    const s = area === 'local' ? localStorage : sessionStorage;
    const entries = Object.keys(s).map((k): [string, string] => [k, s.getItem(k) ?? '']);
    s.clear();
    return { ok: true as const, entries };
  } catch (e) {
    return { ok: false as const, error: String(e) };
  }
}

/** How much the page stores, for the toolbar popup. null = could not be read. */
export async function countEntries() {
  const count = (get: () => Storage) => { try { return get().length; } catch { return null; } };
  let databases: number | null = null;
  try { databases = (await indexedDB.databases()).length; } catch { /* blocked in this frame */ }
  return {
    origin: location.origin,
    href: location.href,
    local: count(() => localStorage),
    session: count(() => sessionStorage),
    databases,
  };
}

/** Facts about the page and what it stores beyond web storage. Every probe is guarded:
 *  a sandboxed frame or an old browser fails one field, not the whole call. */
export async function siteInfo() {
  const errors: string[] = [];
  const guard = async <T>(name: string, fn: () => T | Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch (e) {
      errors.push(name + ': ' + String(e));
      return fallback;
    }
  };
  const est = await guard('storage estimate', async () => {
    const e = (await navigator.storage.estimate()) as StorageEstimate & { usageDetails?: Record<string, number> };
    return { usage: e.usage ?? null, quota: e.quota ?? null, usageDetails: e.usageDetails ?? null };
  }, { usage: null, quota: null, usageDetails: null as Record<string, number> | null });
  const persisted = await guard<boolean | null>('persisted', () => navigator.storage.persisted(), null);
  const serviceWorkers = await guard('service workers', async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map((r) => {
      const w = r.active || r.waiting || r.installing;
      return { scope: r.scope, scriptURL: w ? w.scriptURL : '', state: w ? w.state : 'none', waiting: !!r.waiting };
    });
  }, null as { scope: string; scriptURL: string; state: string; waiting: boolean }[] | null);
  const cacheList = await guard('cache storage', async () => {
    const names = await caches.keys();
    const out: { name: string; entries: number }[] = [];
    for (const name of names) {
      const c = await caches.open(name);
      out.push({ name, entries: (await c.keys()).length });
    }
    return out;
  }, null as { name: string; entries: number }[] | null);
  const jsCookies = await guard<number | null>('document.cookie', () => (document.cookie ? document.cookie.split('; ').length : 0), null);
  const link = document.querySelector('link[rel~="manifest"]') as HTMLLinkElement | null;
  return {
    title: document.title,
    href: location.href,
    origin: location.origin,
    protocol: location.protocol,
    isSecureContext: window.isSecureContext,
    crossOriginIsolated: window.crossOriginIsolated,
    isTopFrame: window === window.top,
    referrer: document.referrer,
    readyState: document.readyState,
    charset: document.characterSet,
    contentType: document.contentType,
    lang: document.documentElement.lang,
    manifest: link ? link.href : null,
    jsVisibleCookies: jsCookies,
    usage: est.usage,
    quota: est.quota,
    usageDetails: est.usageDetails,
    persisted,
    serviceWorkers,
    caches: cacheList,
    errors,
  };
}

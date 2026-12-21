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

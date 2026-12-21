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
    return {
      origin: location.origin,
      href: location.href,
      local: [],
      session: [],
      error: String(e),
    };
  }
}

// Spike check: globals in the extension's isolated world survive between calls.
export function bumpCounter() {
  const g = globalThis as unknown as { __originscopeSpike?: number };
  g.__originscopeSpike = (g.__originscopeSpike ?? 0) + 1;
  return g.__originscopeSpike;
}

import type { FrameStorage, Req, Res } from '../src/shared/protocol';

// Runs inside the inspected page. Must be self-contained: executeScript
// stringifies it, so it cannot use anything from this file's scope.
function readStorage() {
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

// Spike question 3: does this isolated-world global survive between calls?
function bumpCounter() {
  const g = globalThis as unknown as { __originscopeSpike?: number };
  g.__originscopeSpike = (g.__originscopeSpike ?? 0) + 1;
  return g.__originscopeSpike;
}

async function handle(req: Req): Promise<Res<unknown>> {
  try {
    switch (req.t) {
      case 'spike.read': {
        const results = await chrome.scripting.executeScript({
          target: { tabId: req.tabId, allFrames: true },
          func: readStorage,
        });
        const frames: FrameStorage[] = results.map((r) => ({
          frameId: r.frameId,
          ...(r.result as Omit<FrameStorage, 'frameId'>),
        }));
        return { ok: true, data: frames };
      }
      case 'spike.counter': {
        const [r] = await chrome.scripting.executeScript({
          target: { tabId: req.tabId },
          func: bumpCounter,
        });
        return { ok: true, data: r?.result };
      }
    }
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((msg: Req, sender, sendResponse) => {
    // Only our own extension pages may talk to the worker.
    if (sender.id !== chrome.runtime.id) return;
    handle(msg).then(sendResponse);
    return true; // keep the channel open for the async reply
  });
});

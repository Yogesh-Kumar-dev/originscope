// Live mode. Three self-contained functions injected with chrome.scripting.executeScript
// (each is stringified, so none may use imports or outer variables).
//
//   installHooks  (world MAIN)     wraps the page's own write methods and announces writes
//                                  with window.postMessage. Wraps only; the originals always run.
//   installRelay  (isolated world) hears those messages and forwards a bare "something changed"
//                                  to the panel with chrome.runtime.sendMessage.
//   removeLive    (both worlds)    turns it off.
//
// The message carries no data on purpose. The page can forge postMessage, so the panel treats
// it only as a hint to re-read through its own calls, and checks sender.id and sender.tab.id.
// Not covered: assignments such as localStorage.foo = 'x' (no method is called), and iframes
// created after live mode started.

type Kind = 'storage' | 'idb';

export function installHooks(token: string) {
  const g = globalThis as any;
  if (g.__originscopeLive?.token === token) { g.__originscopeLive.on = true; return; }
  if (g.__originscopeLive) g.__originscopeLive.on = false; // an older panel session: silence its wrappers
  const state: { token: string; on: boolean } = { token, on: true };
  g.__originscopeLive = state;
  const notify = (kind: Kind, area?: string) => {
    if (state.on) window.postMessage({ __originscope: state.token, kind, area }, '*');
  };
  const wrap = (proto: any, name: string, after: (self: any, result: any) => void) => {
    const orig = proto?.[name];
    if (typeof orig !== 'function') return;
    proto[name] = function (this: any, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try { after(this, result); } catch { /* never break the page */ }
      return result;
    };
  };

  // Web storage
  for (const m of ['setItem', 'removeItem', 'clear']) {
    wrap(Storage.prototype, m, (self) => notify('storage', self === localStorage ? 'local' : 'session'));
  }

  // IndexedDB: announce when the transaction commits, so a re-read sees the data.
  const onCommit = (tx: IDBTransaction | null | undefined) =>
    tx?.addEventListener('complete', () => notify('idb'), { once: true });
  for (const m of ['put', 'add', 'delete', 'clear']) wrap(IDBObjectStore.prototype, m, (s) => onCommit(s.transaction));
  for (const m of ['update', 'delete']) {
    wrap(IDBCursor.prototype, m, (c) => onCommit((c.source.transaction ?? c.source.objectStore?.transaction)));
  }
  wrap(IDBFactory.prototype, 'deleteDatabase', (_s, req: IDBOpenDBRequest) => req.addEventListener('success', () => notify('idb'), { once: true }));
  wrap(IDBFactory.prototype, 'open', (_s, req: IDBOpenDBRequest) => req.addEventListener('upgradeneeded', () => notify('idb'), { once: true }));
}

export function installRelay(token: string) {
  const g = globalThis as any;
  g.__originscopeRelay?.stop();
  const onMessage = (e: MessageEvent) => {
    if (e.source !== window || e.data?.__originscope !== token) return;
    try { chrome.runtime.sendMessage({ type: 'originscope:change', token, kind: e.data.kind }); } catch { /* panel closed */ }
  };
  // Another tab or window changing storage fires 'storage' here, with no hook needed.
  const onStorage = () => {
    try { chrome.runtime.sendMessage({ type: 'originscope:change', token, kind: 'storage' }); } catch { /* panel closed */ }
  };
  window.addEventListener('message', onMessage);
  window.addEventListener('storage', onStorage);
  g.__originscopeRelay = {
    stop() {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
      g.__originscopeRelay = undefined;
    },
  };
}

export function removeLive() {
  const g = globalThis as any;
  if (g.__originscopeLive) g.__originscopeLive.on = false;
  g.__originscopeRelay?.stop();
}

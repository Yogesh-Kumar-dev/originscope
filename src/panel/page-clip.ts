// Clipboard history capture. Two self-contained functions injected with
// chrome.scripting.executeScript (stringified: no imports, no outer variables), like page-live.ts.
//
//   installClipMain   (world MAIN)     wraps navigator.clipboard.writeText so "Copy" buttons that
//                                      use the async API are seen. The original always runs and
//                                      the text is announced only after it succeeded.
//   installClipRelay  (isolated world) listens for copy and cut events (selection, or what the
//                                      page's own handler put on the clipboard) and forwards the
//                                      text to the panel with chrome.runtime.sendMessage.
//
// No clipboardRead permission is involved: this sees what the PAGE puts on the clipboard, not
// what other apps put there. Password fields are skipped. The page can forge these messages, so
// the panel shows the text as plain text and trusts nothing in it.

export function installClipMain(token: string) {
  const g = globalThis as any;
  if (g.__originscopeClipMain?.token === token) { g.__originscopeClipMain.on = true; return; }
  if (g.__originscopeClipMain) g.__originscopeClipMain.on = false; // older panel session
  const state = { token, on: true };
  g.__originscopeClipMain = state;
  const cb: any = navigator.clipboard;
  const orig = cb?.writeText;
  if (typeof orig !== 'function') return;
  cb.writeText = function (this: any, text: string) {
    const p = orig.call(this, text);
    Promise.resolve(p).then(
      () => { if (state.on) window.postMessage({ __originscopeClip: state.token, text: String(text) }, '*'); },
      () => undefined, // the page handles its own rejection
    );
    return p;
  };
}

export function installClipRelay(token: string) {
  const g = globalThis as any;
  g.__originscopeClipRelay?.stop();
  const MAX = 20000;
  const send = (text: string, source: string) => {
    if (!text) return;
    try {
      chrome.runtime.sendMessage({ type: 'originscope:clip', token, text: text.slice(0, MAX), truncated: text.length > MAX, source, href: location.href });
    } catch { /* panel closed */ }
  };
  // null means "do not record" (password field).
  const selected = (): string | null => {
    const a = document.activeElement as any;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) {
      if (a.type === 'password') return null;
      try { return String(a.value).slice(a.selectionStart, a.selectionEnd); } catch { return ''; }
    }
    return String(getSelection());
  };
  const make = (source: string) => (e: ClipboardEvent) => {
    const base = selected();
    if (base === null) return;
    // Runs after the page's own handlers (bubble phase on window), so it sees data they set.
    let custom = '';
    try { custom = e.clipboardData?.getData('text/plain') ?? ''; } catch { /* unreadable */ }
    send(custom || base, source);
  };
  const onCopy = make('copy');
  const onCut = make('cut');
  const onMessage = (e: MessageEvent) => {
    if (e.source !== window || e.data?.__originscopeClip !== token) return;
    send(String(e.data.text), 'api');
  };
  window.addEventListener('copy', onCopy);
  window.addEventListener('cut', onCut);
  window.addEventListener('message', onMessage);
  g.__originscopeClipRelay = {
    stop() {
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('cut', onCut);
      window.removeEventListener('message', onMessage);
      g.__originscopeClipRelay = undefined;
    },
  };
}

export function removeClip() {
  const g = globalThis as any;
  if (g.__originscopeClipMain) g.__originscopeClipMain.on = false;
  g.__originscopeClipRelay?.stop();
}

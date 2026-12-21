// Export and import actions for each view. Imports never write until the user
// confirms a preview that says how many entries are new and how many overwrite.

import { type Cookie, cookieSet, idbPut, idbRecords, kvSet } from '../api';
import { download, parseCookies, parseIdb, parseWebStorage, pickFile, safeName, type CookiesDoc, type IdbDoc, type WebStorageDoc } from '../lib/io';

import { cookieId, draftOf, useCookies } from './cookies';
import { useIdb } from './idb';
import { useStorage } from './storage';
import { useUi } from './ui';

const now = () => new Date().toISOString();
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const toast = (message: string, error = false) => useUi.getState().showToast({ message, error });
const plural = (n: number, w: string) => `${n} ${n === 1 ? w : w.endsWith('y') ? `${w.slice(0, -1)}ies` : `${w}s`}`;

function frame() {
  const { origin } = useUi.getState();
  const f = useStorage.getState().frames.find((x) => x.origin === origin);
  if (!f) throw new Error('No frame selected.');
  return f;
}

/** Runs fn over items one by one, keeping going after failures; reports the tally. */
async function writeAll<T>(items: T[], fn: (t: T) => Promise<void>) {
  let ok = 0;
  let firstError = '';
  for (const it of items) {
    try { await fn(it); ok++; } catch (e) { firstError ||= msg(e); }
  }
  return { ok, failed: items.length - ok, firstError };
}

function report(what: string, r: { ok: number; failed: number; firstError: string }) {
  if (r.failed) toast(`Imported ${r.ok} of ${plural(r.ok + r.failed, what)}. First error: ${r.firstError}`, true);
  else toast(`Imported ${plural(r.ok, what)}`);
}

// ---- web storage ----

export function exportWebStorage() {
  const { origin, area } = useUi.getState();
  const f = frame();
  const doc: WebStorageDoc = {
    originscope: 1, type: 'web-storage', origin: origin ?? '', area, exportedAt: now(),
    entries: f[area].map(([key, value]) => ({ key, value: value ?? '' })),
  };
  download(`originscope-${safeName(origin ?? 'page')}-${area}Storage.json`, doc);
}

export async function importWebStorage() {
  try {
    const text = await pickFile();
    if (text === null) return;
    const doc = parseWebStorage(text);
    const { area } = useUi.getState();
    const f = frame();
    const existing = new Map(f[area].map(([k, v]) => [k, v ?? '']));
    const overwrites = doc.entries.filter((e) => existing.has(e.key) && existing.get(e.key) !== e.value).length;
    const same = doc.entries.filter((e) => existing.get(e.key) === e.value).length;
    const fresh = doc.entries.length - overwrites - same;
    const lines = [
      `${plural(doc.entries.length, 'entry')} from ${doc.origin || 'unknown origin'} (${doc.area} storage).`,
      `${fresh} new, ${overwrites} will overwrite existing keys, ${same} unchanged.`,
      `They are written to ${area} storage of the selected origin.`,
    ];
    if (doc.area !== area) lines.push(`Note: the file came from ${doc.area} storage; you are importing into ${area}.`);
    useUi.getState().openDialog({
      kind: 'import',
      plan: {
        title: 'Import web storage?', lines,
        run: async () => {
          const r = await writeAll(doc.entries, (e) => kvSet(f.frameId, area, e.key, e.value));
          await useStorage.getState().refresh();
          report('entry', r);
        },
      },
    });
  } catch (e) { toast(msg(e), true); }
}

// ---- cookies ----

export function exportCookies() {
  const { origin } = useUi.getState();
  const doc: CookiesDoc = {
    originscope: 1, type: 'cookies', origin: origin ?? '', exportedAt: now(),
    cookies: useCookies.getState().cookies.map((c: Cookie) => {
      const { storeId: _s, ...d } = draftOf(c);
      return d;
    }),
  };
  download(`originscope-${safeName(origin ?? 'page')}-cookies.json`, doc);
}

export async function importCookies() {
  try {
    const text = await pickFile();
    if (text === null) return;
    const doc = parseCookies(text);
    const have = new Set(useCookies.getState().cookies.map((c) => cookieId(c)));
    const overwrites = doc.cookies.filter((c) => have.has(cookieId({ name: c.name, domain: c.domain || c.host, path: c.path, partitionKey: c.partitionKey }))).length;
    const expired = doc.cookies.filter((c) => c.expirationDate !== undefined && c.expirationDate * 1000 < Date.now()).length;
    const lines = [
      `${plural(doc.cookies.length, 'cookie')} from ${doc.origin || 'unknown origin'}.`,
      `${doc.cookies.length - overwrites} new, ${overwrites} may overwrite existing cookies.`,
      'Each cookie is set for its own host, which can differ from the page you are inspecting.',
    ];
    if (expired) lines.push(`${plural(expired, 'cookie')} already expired, so Chrome will drop ${expired === 1 ? 'it' : 'them'} immediately.`);
    useUi.getState().openDialog({
      kind: 'import',
      plan: {
        title: 'Import cookies?', lines,
        run: async () => {
          const r = await writeAll(doc.cookies, (c) => cookieSet(c));
          await useCookies.getState().load();
          report('cookie', r);
        },
      },
    });
  } catch (e) { toast(msg(e), true); }
}

// ---- IndexedDB ----

const CHUNK = 200;

export async function exportIdb() {
  const { sel } = useIdb.getState();
  if (!sel) return;
  try {
    const f = frame();
    const records: IdbDoc['records'] = [];
    let skipped = 0;
    for (let offset = 0; ; offset += CHUNK) {
      const r = await idbRecords(f.frameId, sel.db, sel.store, offset, CHUNK);
      for (const rec of r.records) {
        if (rec.readOnly) skipped++; // cannot be written back faithfully (big Blob, function)
        else records.push({ key: rec.key, value: rec.value });
      }
      if (offset + CHUNK >= r.total) break;
    }
    const doc: IdbDoc = { originscope: 1, type: 'indexeddb', origin: useUi.getState().origin ?? '', exportedAt: now(), db: sel.db, store: sel.store, records, ...(skipped ? { skipped } : {}) };
    download(`originscope-${safeName(sel.db)}-${safeName(sel.store)}.json`, doc);
    toast(skipped ? `Exported ${plural(records.length, "record")}; ${plural(skipped, "read-only record")} left out.` : `Exported ${plural(records.length, 'record')}`);
  } catch (e) { toast(msg(e), true); }
}

export async function importIdb() {
  const { sel, dbs } = useIdb.getState();
  if (!sel) return;
  try {
    const text = await pickFile();
    if (text === null) return;
    const doc = parseIdb(text);
    const store = dbs.find((d) => d.name === sel.db)?.stores.find((s) => s.name === sel.store);
    if (!store) throw new Error('The target store no longer exists.');
    const inline = store.keyPath !== null;
    const missingKey = !inline && !store.autoIncrement ? doc.records.filter((r) => r.key === undefined).length : 0;
    if (missingKey) throw new Error(`${plural(missingKey, 'record')} have no key, and ${sel.store} needs one.`);
    const lines = [
      `${plural(doc.records.length, 'record')} from ${doc.db} / ${doc.store}.`,
      `They are written into ${sel.db} / ${sel.store}; a record whose key already exists is replaced.`,
      inline ? `Keys come from each value's ${JSON.stringify(store.keyPath)} field.` : store.autoIncrement ? 'Keys from the file are kept where present.' : 'Keys come from the file.',
    ];
    if (doc.skipped) lines.push(`The file was exported without ${plural(doc.skipped, 'read-only record')}.`);
    const f = frame();
    useUi.getState().openDialog({
      kind: 'import',
      plan: {
        title: 'Import records?', lines,
        run: async () => {
          const r = await writeAll(doc.records, (rec) => idbPut(f.frameId, sel.db, sel.store, rec.value, inline ? undefined : rec.key).then(() => undefined));
          await useIdb.getState().loadDbs();
          report('record', r);
        },
      },
    });
  } catch (e) { toast(msg(e), true); }
}


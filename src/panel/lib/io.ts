// Export/import file formats and the browser plumbing (download, file picker).
// One JSON document per view. Parsers validate everything: files come from outside.

import type { Area, Tagged } from '../../shared/types';
import type { CookieDraft, SameSite } from '../api';

export type WebStorageDoc = { originscope: 1; type: 'web-storage'; origin: string; area: Area; exportedAt: string; entries: { key: string; value: string }[] };
export type CookiesDoc = { originscope: 1; type: 'cookies'; origin: string; exportedAt: string; cookies: Omit<CookieDraft, 'storeId'>[] };
export type IdbDoc = { originscope: 1; type: 'indexeddb'; origin: string; exportedAt: string; db: string; store: string; records: { key: Tagged; value: Tagged }[]; skipped?: number };

export function download(filename: string, doc: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const safeName = (s: string) => s.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_');

const fail = (m: string): never => { throw new Error(m); };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseEnvelope(text: string, type: string): Record<string, unknown> {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { return fail('This file is not valid JSON.'); }
  if (!isObj(doc) || doc.originscope !== 1) return fail('Not an OriginScope export (missing "originscope": 1).');
  if (doc.type !== type) return fail(`This file holds ${String(doc.type)} data, but you are importing ${type} here.`);
  return doc;
}

export function parseWebStorage(text: string): WebStorageDoc {
  const d = parseEnvelope(text, 'web-storage');
  if (!Array.isArray(d.entries)) fail('"entries" must be a list.');
  const entries = (d.entries as unknown[]).map((e, i) => {
    if (!isObj(e) || typeof e.key !== 'string' || typeof e.value !== 'string') return fail(`Entry ${i + 1} needs a string key and string value.`);
    return { key: e.key as string, value: e.value as string };
  });
  return { originscope: 1, type: 'web-storage', origin: String(d.origin ?? ''), area: d.area === 'session' ? 'session' : 'local', exportedAt: String(d.exportedAt ?? ''), entries };
}

const SAMESITE: SameSite[] = ['no_restriction', 'lax', 'strict', 'unspecified'];

export function parseCookies(text: string): CookiesDoc {
  const d = parseEnvelope(text, 'cookies');
  if (!Array.isArray(d.cookies)) fail('"cookies" must be a list.');
  const cookies = (d.cookies as unknown[]).map((c, i) => {
    if (!isObj(c) || typeof c.name !== 'string' || !c.name) return fail(`Cookie ${i + 1} needs a name.`);
    const host = typeof c.host === 'string' ? c.host : typeof c.domain === 'string' ? c.domain.replace(/^\./, '') : '';
    if (!host) return fail(`Cookie "${c.name}" needs a host or domain.`);
    return {
      name: c.name as string,
      value: typeof c.value === 'string' ? c.value : '',
      domain: typeof c.domain === 'string' ? c.domain : '',
      host,
      path: typeof c.path === 'string' && (c.path as string).startsWith('/') ? (c.path as string) : '/',
      secure: c.secure === true,
      httpOnly: c.httpOnly === true,
      sameSite: SAMESITE.includes(c.sameSite as SameSite) ? (c.sameSite as SameSite) : 'unspecified',
      expirationDate: typeof c.expirationDate === 'number' ? c.expirationDate : undefined,
      partitionKey: isObj(c.partitionKey) ? (c.partitionKey as CookieDraft['partitionKey']) : undefined,
    };
  });
  return { originscope: 1, type: 'cookies', origin: String(d.origin ?? ''), exportedAt: String(d.exportedAt ?? ''), cookies };
}

export function parseIdb(text: string): IdbDoc {
  const d = parseEnvelope(text, 'indexeddb');
  if (typeof d.db !== 'string' || typeof d.store !== 'string') fail('Missing "db" or "store".');
  if (!Array.isArray(d.records)) fail('"records" must be a list.');
  const records = (d.records as unknown[]).map((r, i) => {
    if (!isObj(r) || !('value' in r)) return fail(`Record ${i + 1} needs a "value".`);
    return { key: r.key, value: r.value };
  });
  return { originscope: 1, type: 'indexeddb', origin: String(d.origin ?? ''), exportedAt: String(d.exportedAt ?? ''), db: d.db as string, store: d.store as string, records, skipped: typeof d.skipped === 'number' ? d.skipped : undefined };
}

export function pickFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => resolve(input.files?.[0] ? await input.files[0].text() : null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

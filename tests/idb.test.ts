import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { idbCall } from '../src/panel/page-idb';

// Chrome runs page functions from their source text, in the page, with only globals in scope.
// Rebuild idbCall that way so a stray reference to something outside its body fails here.
const run: (req: unknown) => Promise<any> = new Function(`return (${idbCall.toString()})`)();

const open = (name: string, version?: number, upgrade?: (db: IDBDatabase) => void) =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(name, version);
    r.onupgradeneeded = () => upgrade?.(r.result);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const done = (tx: IDBTransaction) => new Promise<void>((r) => (tx.oncomplete = () => r()));

async function seed(value: unknown) {
  const db = await open('t', 1, (d) => {
    d.createObjectStore('out');
    d.createObjectStore('auto', { autoIncrement: true });
    d.createObjectStore('inl', { keyPath: 'id' }).createIndex('n', 'name');
  });
  const tx = db.transaction('out', 'readwrite');
  tx.objectStore('out').put(value, 'v');
  await done(tx);
  db.close();
}

const read = async (store: string, key: IDBValidKey) => {
  const db = await open('t');
  const v = await new Promise<any>((res) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => res(q.result); });
  db.close();
  return v;
};

const nasty = () => {
  const cyc: any = { name: 'c' }; cyc.self = cyc;
  const shared = { s: 1 };
  return {
    d: new Date('2020-01-02T03:04:05.000Z'), bad: new Date(NaN),
    m: new Map<unknown, unknown>([['k', { x: 1 }], [2, new Set([1, 2])]]),
    re: /ab+c/gi, big: 12345678901234567890n, nan: NaN, inf: Infinity, ninf: -Infinity, nz: -0, u: undefined,
    f32: new Float32Array([1.5, 2.5]), u8: new Uint8Array([1, 2, 3]), ab: new Uint8Array([9, 8]).buffer,
    blob: new Blob(['hello'], { type: 'text/plain' }), file: new File(['xyz'], 'a.txt', { type: 'text/plain', lastModified: 5 }),
    cyc, a: shared, b: shared, tagged: { $type: 'Date', v: 'looks tagged' }, arr: [1, [2, [3]]],
  };
};

beforeAll(async () => { await seed(nasty()); });

describe('idbCall', () => {
  it('lists databases, stores, key modes and indexes', async () => {
    const r = await run({ op: 'list' });
    expect(r.ok).toBe(true);
    const t = r.databases.find((d: any) => d.name === 't');
    expect(t.stores.map((s: any) => s.name).sort()).toEqual(['auto', 'inl', 'out']);
    expect(t.stores.find((s: any) => s.name === 'auto').autoIncrement).toBe(true);
    expect(t.stores.find((s: any) => s.name === 'inl')).toMatchObject({ keyPath: 'id', indexes: [{ name: 'n', keyPath: 'name' }] });
  });

  it('serializes special values into tagged JSON', async () => {
    const { records } = await run({ op: 'records', db: 't', store: 'out', offset: 0, limit: 10 });
    const v = records[0].value;
    expect(records[0].readOnly).toBe(false);
    expect(v.d).toEqual({ $type: 'Date', v: '2020-01-02T03:04:05.000Z' });
    expect(v.bad).toEqual({ $type: 'Date', v: null });
    expect(v.m.v[1]).toEqual([2, { $type: 'Set', v: [1, 2] }]);
    expect(v.big).toEqual({ $type: 'BigInt', v: '12345678901234567890' });
    for (const [k, t] of [['nan', 'NaN'], ['inf', 'Infinity'], ['ninf', '-Infinity'], ['nz', '-0'], ['u', 'undefined']] as const) expect(v[k]).toEqual({ $type: t });
    expect(v.f32).toMatchObject({ $type: 'TypedArray', kind: 'Float32Array' });
    expect(v.blob).toMatchObject({ $type: 'Blob', size: 5, type: 'text/plain' });
    expect(v.cyc.self).toEqual({ $type: 'Ref', path: ['cyc'] });
    expect(v.tagged).toEqual({ $type: 'Object', v: { $type: 'Date', v: 'looks tagged' } });
  });

  it('round-trips every value type faithfully', async () => {
    const { records } = await run({ op: 'records', db: 't', store: 'out', offset: 0, limit: 10 });
    expect((await run({ op: 'put', db: 't', store: 'out', key: 'copy', value: records[0].value })).ok).toBe(true);
    const c = await read('out', 'copy');
    expect(c.d.getTime()).toBe(Date.parse('2020-01-02T03:04:05.000Z'));
    expect(Number.isNaN(c.bad.getTime())).toBe(true);
    expect(c.m.get(2)).toEqual(new Set([1, 2]));
    expect(c.re.source).toBe('ab+c'); expect(c.re.flags).toBe('gi');
    expect(c.big).toBe(12345678901234567890n);
    expect(Object.is(c.nz, -0)).toBe(true);
    expect(Number.isNaN(c.nan)).toBe(true);
    expect('u' in c && c.u === undefined).toBe(true);
    expect(Array.from(c.f32)).toEqual([1.5, 2.5]);
    expect(c.f32).toBeInstanceOf(Float32Array);
    expect(Array.from(new Uint8Array(c.ab))).toEqual([9, 8]);
    expect(await c.blob.text()).toBe('hello');
    // File names are not asserted: Node's structuredClone (used by fake-indexeddb) turns a File into a
    // plain Blob. Verified in real Chrome, where file.name and lastModified survive the round trip.
    expect(await c.file.text()).toBe('xyz');
    expect(c.cyc.self).toBe(c.cyc);
    expect(c.a).toBe(c.b);
    expect(c.tagged).toEqual({ $type: 'Date', v: 'looks tagged' }); // stays a plain object
    // and re-reading the copy gives the same tagged form as the original
    const again = (await run({ op: 'records', db: 't', store: 'out', offset: 0, limit: 10 })).records;
    const byKey = Object.fromEntries(again.map((r: any) => [r.key, r.value]));
    expect(byKey.copy).toEqual(byKey.v);
  });

  it('marks records read-only when a Blob is too large to inline', async () => {
    const db = await open('t');
    const tx = db.transaction('out', 'readwrite');
    tx.objectStore('out').put({ b: new Blob([new Uint8Array(1024 * 1024 + 1)]) }, 'big');
    await done(tx); db.close();
    const { records } = await run({ op: 'records', db: 't', store: 'out', offset: 0, limit: 10 });
    const big = records.find((r: any) => r.key === 'big');
    expect(big.readOnly).toBe(true);
    expect(big.value.b).toMatchObject({ $type: 'Blob', truncated: true });
    expect(big.value.b.v).toBeUndefined();
  });

  it('pages with offset and limit and reports the total', async () => {
    const db = await open('t');
    const tx = db.transaction('auto', 'readwrite');
    for (let i = 0; i < 25; i++) tx.objectStore('auto').put({ i });
    await done(tx); db.close();
    const p1 = await run({ op: 'records', db: 't', store: 'auto', offset: 0, limit: 10 });
    const p3 = await run({ op: 'records', db: 't', store: 'auto', offset: 20, limit: 10 });
    expect(p1.total).toBe(25);
    expect(p1.records.map((r: any) => r.value.i)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p3.records.map((r: any) => r.value.i)).toEqual([20, 21, 22, 23, 24]);
  });

  it('handles auto-increment and inline keys; ignores a supplied key for inline stores', async () => {
    expect((await run({ op: 'put', db: 't', store: 'auto', value: { n: 1 } })).key).toBe(26);
    const r = await run({ op: 'put', db: 't', store: 'inl', key: 'ignored', value: { id: 7, name: 'z' } });
    expect(r).toEqual({ ok: true, key: 7 });
  });

  it('deletes one record and clears a store', async () => {
    expect((await run({ op: 'delete', db: 't', store: 'out', key: 'copy' })).ok).toBe(true);
    expect(await read('out', 'copy')).toBeUndefined();
    expect((await run({ op: 'clear', db: 't', store: 'auto' })).ok).toBe(true);
    expect((await run({ op: 'records', db: 't', store: 'auto', offset: 0, limit: 5 })).total).toBe(0);
  });

  it('reports errors instead of throwing', async () => {
    expect(await run({ op: 'put', db: 't', store: 'out', key: 'z', value: { $type: 'Nope' } })).toEqual({ ok: false, error: 'Error: Cannot write a value tagged Nope' });
    const dup = await run({ op: 'put', db: 't', store: 'inl', value: { id: 'k' } }); // fine: string keys allowed
    expect(dup.ok).toBe(true);
    expect((await run({ op: 'records', db: 't', store: 'missing', offset: 0, limit: 5 })).ok).toBe(false);
    expect((await run({ op: 'nope' })).ok).toBe(false);
  });
});

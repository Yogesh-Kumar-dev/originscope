// Runs INSIDE the inspected page (via chrome.scripting.executeScript).
// It must stay one self-contained function: executeScript stringifies it, so no
// imports and no helpers from outside its body. The tagged-JSON serializer lives
// inside it for that reason; the panel treats tagged values as plain JSON.
//
// Tagged values: {"$type": "Date" | "Map" | "Set" | "RegExp" | "BigInt" | "NaN" |
// "Infinity" | "-Infinity" | "-0" | "undefined" | "TypedArray" | "ArrayBuffer" |
// "Blob" | "File" | "Error" | "Ref" | "Object" | "Unsupported", ...}.
// "Object" wraps a plain object that already has its own "$type" key.
// Blobs up to 1 MB are inlined as base64; bigger ones are metadata only and make
// the record read-only. A Ref points at an earlier object by path (cycles, shared
// objects); anything inside a Map or Set cannot be a Ref target.

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function idbCall(req: any): Promise<any> {
  const MAX_BLOB = 1024 * 1024;
  let readOnly = false;

  const toB64 = (u8: Uint8Array) => {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fromB64 = (b: string) => {
    const s = atob(b);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  };
  const TYPED = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array'];

  async function ser(v: any, path: (string | number)[] | null, seen: Map<object, (string | number)[] | null>): Promise<any> {
    if (v === undefined) return { $type: 'undefined' };
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') {
      if (Number.isNaN(v)) return { $type: 'NaN' };
      if (v === Infinity) return { $type: 'Infinity' };
      if (v === -Infinity) return { $type: '-Infinity' };
      if (Object.is(v, -0)) return { $type: '-0' };
      return v;
    }
    if (typeof v === 'bigint') return { $type: 'BigInt', v: v.toString() };
    if (typeof v === 'function' || typeof v === 'symbol') { readOnly = true; return { $type: 'Unsupported', v: String(v) }; }
    if (seen.has(v)) {
      const p = seen.get(v);
      if (p) return { $type: 'Ref', path: p };
      readOnly = true;
      return { $type: 'Unsupported', v: 'circular reference' };
    }
    seen.set(v, path);
    const sub = (k: string | number) => (path ? [...path, k] : null);
    if (v instanceof Date) return { $type: 'Date', v: Number.isNaN(+v) ? null : v.toISOString() };
    if (v instanceof RegExp) return { $type: 'RegExp', source: v.source, flags: v.flags };
    if (v instanceof Error) return { $type: 'Error', name: v.name, message: v.message };
    if (v instanceof ArrayBuffer) return { $type: 'ArrayBuffer', v: toB64(new Uint8Array(v)) };
    if (ArrayBuffer.isView(v)) {
      const kind = v.constructor.name;
      if (!TYPED.includes(kind)) { readOnly = true; return { $type: 'Unsupported', v: kind }; }
      return { $type: 'TypedArray', kind, v: toB64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    }
    if (v instanceof Blob) {
      const base: any = { $type: v instanceof File ? 'File' : 'Blob', size: v.size, type: v.type };
      if (v instanceof File) { base.name = v.name; base.lastModified = v.lastModified; }
      if (v.size <= MAX_BLOB) base.v = toB64(new Uint8Array(await v.arrayBuffer()));
      else { base.truncated = true; readOnly = true; }
      return base;
    }
    if (v instanceof Map) {
      const out: any[] = [];
      for (const [k, x] of v) out.push([await ser(k, null, seen), await ser(x, null, seen)]);
      return { $type: 'Map', v: out };
    }
    if (v instanceof Set) {
      const out: any[] = [];
      for (const x of v) out.push(await ser(x, null, seen));
      return { $type: 'Set', v: out };
    }
    if (Array.isArray(v)) {
      const out: any[] = [];
      for (let i = 0; i < v.length; i++) out.push(await ser(v[i], sub(i), seen));
      return out;
    }
    const o: any = {};
    for (const k of Object.keys(v)) o[k] = await ser(v[k], sub(k), seen);
    return Object.prototype.hasOwnProperty.call(v, '$type') ? { $type: 'Object', v: o } : o;
  }

  function des(n: any, path: (string | number)[], built: Map<string, any>): any {
    if (n === null || typeof n !== 'object') return n;
    const reg = (x: any) => { built.set(JSON.stringify(path), x); return x; };
    if (Array.isArray(n)) {
      const out: any[] = reg([]);
      n.forEach((x, i) => out.push(des(x, [...path, i], built)));
      return out;
    }
    switch (n.$type) {
      case undefined: {
        const o: any = reg({});
        for (const k of Object.keys(n)) o[k] = des(n[k], [...path, k], built);
        return o;
      }
      case 'Object': {
        const o: any = reg({});
        for (const k of Object.keys(n.v)) o[k] = des(n.v[k], [...path, k], built);
        return o;
      }
      case 'undefined': return undefined;
      case 'NaN': return NaN;
      case 'Infinity': return Infinity;
      case '-Infinity': return -Infinity;
      case '-0': return -0;
      case 'BigInt': return BigInt(n.v);
      case 'Date': return reg(new Date(n.v === null ? NaN : n.v));
      case 'RegExp': return reg(new RegExp(n.source, n.flags));
      case 'Error': { const e = new Error(n.message); e.name = n.name; return reg(e); }
      case 'ArrayBuffer': return reg(fromB64(n.v).buffer);
      case 'TypedArray': {
        const bytes = fromB64(n.v);
        return reg(new (globalThis as any)[n.kind](bytes.buffer));
      }
      case 'Blob': return reg(new Blob([fromB64(n.v)], { type: n.type }));
      case 'File': return reg(new File([fromB64(n.v)], n.name, { type: n.type, lastModified: n.lastModified }));
      case 'Map': {
        const m = reg(new Map());
        for (const [k, x] of n.v) m.set(des(k, [], new Map()), des(x, [], new Map()));
        return m;
      }
      case 'Set': {
        const s = reg(new Set());
        for (const x of n.v) s.add(des(x, [], new Map()));
        return s;
      }
      case 'Ref': return built.get(JSON.stringify(n.path));
      default: throw new Error(`Cannot write a value tagged ${n.$type}`);
    }
  }

  const serialize = (v: any) => ser(v, [], new Map());
  const deserialize = (n: any) => des(n, [], new Map());
  const wrap = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const openDb = (name: string) => new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(name);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Database is blocked by another connection.'));
  });
  const done = (tx: IDBTransaction) => new Promise<void>((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error ?? new Error('Transaction failed'));
    tx.onabort = () => rej(tx.error ?? new Error('Transaction aborted'));
  });

  async function withStore<T>(db: string, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => Promise<T>): Promise<T> {
    const d = await openDb(db);
    try {
      const tx = d.transaction(store, mode);
      const fin = done(tx);
      // If fn throws first, nobody awaits fin; without this the page logs an unhandled rejection.
      fin.catch(() => undefined);
      const out = await fn(tx.objectStore(store));
      await fin;
      return out;
    } finally {
      d.close(); // an open connection would block page upgrades
    }
  }

  try {
    switch (req.op) {
      case 'list': {
        const infos = (await indexedDB.databases()).filter((i) => i.name);
        const databases: any[] = [];
        for (const info of infos) {
          const d = await openDb(info.name!);
          try {
            const names = Array.from(d.objectStoreNames);
            const stores: any[] = [];
            if (names.length) {
              const tx = d.transaction(names, 'readonly');
              for (const n of names) {
                const s = tx.objectStore(n);
                stores.push({
                  name: n,
                  keyPath: s.keyPath,
                  autoIncrement: s.autoIncrement,
                  count: await wrap(s.count()),
                  indexes: Array.from(s.indexNames).map((i) => { const x = s.index(i); return { name: i, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry }; }),
                });
              }
            }
            databases.push({ name: info.name, version: d.version, stores });
          } finally { d.close(); }
        }
        return { ok: true, databases };
      }
      case 'records': {
        const { raw, total, keyPath } = await withStore(req.db, req.store, 'readonly', async (s) => {
          const total = await wrap(s.count());
          const raw: { key: any; value: any }[] = [];
          await new Promise<void>((res, rej) => {
            const c = s.openCursor();
            let first = true;
            c.onerror = () => rej(c.error);
            c.onsuccess = () => {
              const cur = c.result;
              if (!cur) return res();
              if (first && req.offset > 0) { first = false; cur.advance(req.offset); return; }
              first = false;
              raw.push({ key: cur.key, value: cur.value });
              if (raw.length >= req.limit) return res();
              cur.continue();
            };
          });
          return { raw, total, keyPath: s.keyPath };
        });
        // Serialize after the transaction: reading a Blob is async and would let it auto-commit.
        const records: any[] = [];
        for (const r of raw) {
          readOnly = false;
          const key = await serialize(r.key);
          const value = await serialize(r.value);
          records.push({ key, value, readOnly });
        }
        return { ok: true, records, total, keyPath };
      }
      case 'put': {
        const value = deserialize(req.value);
        const key = await withStore(req.db, req.store, 'readwrite', async (s) => {
          const hasKey = req.key !== undefined && s.keyPath === null;
          return wrap(hasKey ? s.put(value, deserialize(req.key)) : s.put(value));
        });
        return { ok: true, key: await serialize(key) };
      }
      case 'delete': {
        await withStore(req.db, req.store, 'readwrite', (s) => wrap(s.delete(deserialize(req.key))));
        return { ok: true };
      }
      case 'clear': {
        await withStore(req.db, req.store, 'readwrite', (s) => wrap(s.clear()));
        return { ok: true };
      }
      default: return { ok: false, error: `Unknown op ${req.op}` };
    }
  } catch (e: any) {
    return { ok: false, error: e?.name ? `${e.name}: ${e.message}` : String(e) };
  }
}

import { create } from 'zustand';
import type { IdbDatabase, IdbRecord, Tagged } from '../../shared/types';
import { idbClear, idbDelete, idbList, idbPut, idbRecords } from '../api';
import { idOf } from '../lib/tagged';
import { useStorage } from './storage';
import { useUi } from './ui';

export const PAGE_SIZE = 50;

type IdbState = {
  dbs: IdbDatabase[];
  sel: { db: string; store: string } | null;
  records: IdbRecord[];
  total: number;
  offset: number;
  selectedId: string | null;
  loading: boolean;
  error: string | null;
  loadDbs: () => Promise<void>;
  selectStore: (db: string, store: string) => Promise<void>;
  page: (offset: number) => Promise<void>;
  selectRecord: (id: string | null) => void;
  put: (value: Tagged, key?: Tagged, previous?: IdbRecord) => Promise<void>;
  remove: (rec: IdbRecord) => Promise<void>;
  clear: () => Promise<void>;
};

function frameId(): number {
  const { origin } = useUi.getState();
  const f = useStorage.getState().frames.find((x) => x.origin === origin);
  if (!f) throw new Error('No frame selected.');
  return f.frameId;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const toast = (message: string, extra: { undo?: () => Promise<void>; error?: boolean } = {}) =>
  useUi.getState().showToast({ message, ...extra });

export const useIdb = create<IdbState>()((set, get) => ({
  dbs: [], sel: null, records: [], total: 0, offset: 0, selectedId: null, loading: false, error: null,

  loadDbs: async () => {
    set({ loading: true, error: null });
    try {
      const { databases } = await idbList(frameId());
      set({ dbs: databases });
      const { sel } = get();
      const stillThere = sel && databases.find((d) => d.name === sel.db)?.stores.some((s) => s.name === sel.store);
      if (stillThere) await get().page(get().offset);
      else set({ sel: null, records: [], total: 0, offset: 0, selectedId: null });
    } catch (e) {
      set({ error: msg(e), dbs: [] });
    } finally {
      set({ loading: false });
    }
  },

  selectStore: async (db, store) => {
    set({ sel: { db, store }, offset: 0, selectedId: null });
    await get().page(0);
  },

  page: async (offset) => {
    const { sel } = get();
    if (!sel) return;
    set({ loading: true, error: null });
    try {
      let r = await idbRecords(frameId(), sel.db, sel.store, offset, PAGE_SIZE);
      // The last record on a page may have been deleted: step back a page.
      if (r.records.length === 0 && offset > 0) {
        offset = Math.max(0, offset - PAGE_SIZE);
        r = await idbRecords(frameId(), sel.db, sel.store, offset, PAGE_SIZE);
      }
      set({ records: r.records, total: r.total, offset });
    } catch (e) {
      set({ error: msg(e) });
    } finally {
      set({ loading: false });
    }
  },

  selectRecord: (selectedId) => set({ selectedId }),

  // `previous` is the record being replaced (edit), so undo can restore it.
  put: async (value, key, previous) => {
    const { sel } = get();
    if (!sel) return;
    try {
      const f = frameId();
      const res = await idbPut(f, sel.db, sel.store, value, key);
      const newKey = res.key;
      await get().loadDbs();
      set({ selectedId: idOf(newKey) });
      toast(previous ? 'Saved record' : 'Added record', {
        undo: async () => {
          try {
            if (previous) await idbPut(f, sel.db, sel.store, previous.value, previous.key);
            else await idbDelete(f, sel.db, sel.store, newKey);
            await get().loadDbs();
          } catch (e) { toast(msg(e), { error: true }); }
        },
      });
    } catch (e) { toast(msg(e), { error: true }); }
  },

  remove: async (rec) => {
    const { sel } = get();
    if (!sel) return;
    try {
      const f = frameId();
      await idbDelete(f, sel.db, sel.store, rec.key);
      set({ selectedId: null });
      await get().loadDbs();
      toast('Deleted record', {
        // A read-only record (big Blob, function) cannot be written back faithfully.
        undo: rec.readOnly ? undefined : async () => {
          try {
            await idbPut(f, sel.db, sel.store, rec.value, rec.key);
            await get().loadDbs();
          } catch (e) { toast(msg(e), { error: true }); }
        },
      });
    } catch (e) { toast(msg(e), { error: true }); }
  },

  clear: async () => {
    const { sel } = get();
    if (!sel) return;
    try {
      await idbClear(frameId(), sel.db, sel.store);
      set({ selectedId: null, offset: 0 });
      await get().loadDbs();
      toast(`Cleared ${sel.store}`);
    } catch (e) { toast(msg(e), { error: true }); }
  },
}));

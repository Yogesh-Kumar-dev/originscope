import { create } from 'zustand';
import { type Cookie, type CookieDraft, cookieRemove, cookieSet, cookiesGetAll } from '../api';
import { useStorage } from './storage';
import { useUi } from './ui';

export const cookieId = (c: Pick<Cookie, 'name' | 'domain' | 'path' | 'partitionKey'>) =>
  JSON.stringify([c.name, c.domain, c.path, c.partitionKey ?? null]);

export const draftOf = (c: Cookie): CookieDraft => ({
  name: c.name,
  value: c.value,
  domain: c.hostOnly ? '' : c.domain,
  host: c.domain.replace(/^\./, ''),
  path: c.path,
  secure: c.secure,
  httpOnly: c.httpOnly,
  sameSite: c.sameSite,
  expirationDate: c.session ? undefined : c.expirationDate,
  storeId: c.storeId,
  partitionKey: c.partitionKey,
});

type State = {
  cookies: Cookie[];
  url: string | null;
  selectedId: string | null;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  select: (id: string | null) => void;
  save: (oldCookie: Cookie | null, draft: CookieDraft) => Promise<void>;
  remove: (c: Cookie) => Promise<void>;
  clear: () => Promise<void>;
};

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const toast = (message: string, extra: { undo?: () => Promise<void>; error?: boolean } = {}) =>
  useUi.getState().showToast({ message, ...extra });

function pageUrl(): string | null {
  const { origin } = useUi.getState();
  const f = useStorage.getState().frames.find((x) => x.origin === origin);
  return f && /^https?:/.test(f.href) ? f.href : null;
}

export const useCookies = create<State>()((set, get) => ({
  cookies: [], url: null, selectedId: null, loading: false, error: null,

  load: async () => {
    const url = pageUrl();
    if (!url) { set({ cookies: [], url: null, error: null }); return; }
    set({ loading: true, error: null, url });
    try {
      set({ cookies: await cookiesGetAll(url) });
    } catch (e) {
      set({ error: msg(e), cookies: [] });
    } finally {
      set({ loading: false });
    }
  },

  select: (selectedId) => set({ selectedId }),

  // oldCookie set and different identity means rename/move: write the new one, then remove the old.
  save: async (oldCookie, draft) => {
    try {
      await cookieSet(draft);
      if (oldCookie && cookieId(oldCookie) !== cookieId({ ...draft, domain: draft.domain || oldCookie.domain })) {
        await cookieRemove(oldCookie);
      }
      await get().load();
      toast(oldCookie ? `Saved ${draft.name}` : `Added ${draft.name}`, {
        undo: async () => {
          try {
            if (oldCookie) {
              await cookieSet(draftOf(oldCookie));
              if (cookieId(oldCookie) !== cookieId({ ...draft, domain: draft.domain || oldCookie.domain })) {
                const now = get().cookies.find((c) => c.name === draft.name && c.path === draft.path);
                if (now) await cookieRemove(now);
              }
            } else {
              const now = get().cookies.find((c) => c.name === draft.name && c.path === draft.path);
              if (now) await cookieRemove(now);
            }
            await get().load();
          } catch (e) { toast(msg(e), { error: true }); }
        },
      });
    } catch (e) { toast(msg(e), { error: true }); }
  },

  remove: async (c) => {
    try {
      await cookieRemove(c);
      set({ selectedId: null });
      await get().load();
      toast(`Deleted ${c.name}`, {
        undo: async () => {
          try { await cookieSet(draftOf(c)); await get().load(); } catch (e) { toast(msg(e), { error: true }); }
        },
      });
    } catch (e) { toast(msg(e), { error: true }); }
  },

  // A cookie Chrome refuses to remove does not stop the rest; undo restores only what went.
  clear: async () => {
    const all = get().cookies;
    const results = await Promise.allSettled(all.map(cookieRemove));
    const gone = all.filter((_, i) => results[i]!.status === 'fulfilled');
    set({ selectedId: null });
    await get().load();
    const failed = all.length - gone.length;
    toast(failed ? `Deleted ${gone.length} of ${all.length} cookies` : `Deleted ${gone.length} cookies`, {
      error: failed > 0,
      undo: async () => {
        const back = await Promise.allSettled(gone.map((c) => cookieSet(draftOf(c))));
        await get().load();
        const lost = back.filter((r) => r.status === 'rejected').length;
        if (lost) toast(`Could not restore ${lost} of ${gone.length} cookies`, { error: true });
      },
    });
  },
}));

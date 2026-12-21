import { create } from 'zustand';
import { liveStart, liveStop, newToken, onLiveChange } from '../api';
import { useIdb } from './idb';
import { useStorage } from './storage';
import { useUi } from './ui';

type State = {
  on: boolean;
  token: string;
  toggle: () => Promise<void>;
  /** Re-inject after the page navigated (hooks live in the page and are lost on reload). */
  reinject: () => Promise<void>;
};

let unsubscribe: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const pending = new Set<'storage' | 'idb'>();

function flush() {
  const kinds = [...pending];
  pending.clear();
  if (kinds.includes('storage')) void useStorage.getState().refresh();
  if (kinds.includes('idb')) void useIdb.getState().loadDbs();
}

export const useLive = create<State>()((set, get) => ({
  on: false,
  token: newToken(),

  toggle: async () => {
    if (get().on) {
      unsubscribe?.(); unsubscribe = null;
      clearTimeout(timer);
      set({ on: false });
      await liveStop();
      return;
    }
    const token = newToken();
    set({ on: true, token });
    // A burst of writes becomes one refresh.
    unsubscribe = onLiveChange(token, (kind) => {
      pending.add(kind);
      clearTimeout(timer);
      timer = setTimeout(flush, 150);
    });
    await liveStart(token);
    useUi.getState().showToast({ message: 'Live updates on for this page' });
  },

  reinject: async () => { if (get().on) await liveStart(get().token); },
}));

import { create } from 'zustand';
import { clipStart, clipStop, newToken, onClipboard } from '../api';
import { useUi } from './ui';

export const MAX_ITEMS = 50;

export type ClipItem = { id: number; time: number; text: string; truncated: boolean; source: 'copy' | 'cut' | 'api'; href: string };

type State = {
  on: boolean;
  paused: boolean;
  token: string;
  items: ClipItem[];
  selectedId: number | null;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  setPaused: (p: boolean) => void;
  clear: () => void;
  remove: (id: number) => void;
  select: (id: number | null) => void;
  reinject: () => Promise<void>;
};

let unsubscribe: (() => void) | null = null;
let nextId = 1;

export const useClipboard = create<State>()((set, get) => ({
  on: false, paused: false, token: newToken(), items: [], selectedId: null,

  enable: async () => {
    const token = newToken();
    set({ on: true, paused: false, token });
    unsubscribe = onClipboard(token, (m) => {
      const s = get();
      if (s.paused) return;
      // The same text copied twice in a row is one entry.
      if (s.items[0]?.text === m.text) return;
      const item: ClipItem = { id: nextId++, time: Date.now(), ...m };
      set({ items: [item, ...s.items].slice(0, MAX_ITEMS) });
    });
    await clipStart(token);
  },

  // Turning it off forgets everything: the history only exists while it is on.
  disable: async () => {
    unsubscribe?.(); unsubscribe = null;
    set({ on: false, paused: false, items: [], selectedId: null });
    await clipStop();
  },

  setPaused: (paused) => set({ paused }),
  clear: () => set({ items: [], selectedId: null }),
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id), selectedId: s.selectedId === id ? null : s.selectedId })),
  select: (selectedId) => set({ selectedId }),
  reinject: async () => { if (get().on) await clipStart(get().token); },
}));

export async function copyBack(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    useUi.getState().showToast({ message: 'Copied to the clipboard' });
  } catch {
    useUi.getState().showToast({ message: 'The browser blocked writing to the clipboard.', error: true });
  }
}

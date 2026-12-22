import { create } from 'zustand';
import type { Area } from '../../shared/types';

export type Theme = 'dark' | 'light';

/** What an import will do, shown to the user before anything is written. */
export type ImportPlan = { title: string; lines: string[]; run: () => Promise<void> };

export type Dialog =
  | { kind: 'edit'; key: string | null } // null key = add
  | { kind: 'delete'; key: string }
  | { kind: 'kv-clear' }
  | { kind: 'cookie-clear' }
  | { kind: 'idb-edit'; key: string | null } // key = JSON of the tagged key; null = add
  | { kind: 'idb-delete'; key: string }
  | { kind: 'idb-clear' }
  | { kind: 'cookie-edit'; id: string | null } // id from cookieId(); null = add
  | { kind: 'cookie-delete'; id: string }
  | { kind: 'import'; plan: ImportPlan }
  | null;

export type Toast = { id: number; message: string; undo?: () => Promise<void>; error?: boolean } | null;

export type View = 'kv' | 'idb' | 'cookies' | 'clipboard' | 'site';

type UiState = {
  view: View;
  setView: (v: View) => void;
  dialog: Dialog;
  toast: Toast;
  openDialog: (d: Dialog) => void;
  showToast: (t: Omit<NonNullable<Toast>, 'id'> | null) => void;
  theme: Theme;
  origin: string | null;
  area: Area;
  selectedKey: string | null;
  filter: string;
  setTheme: (t: Theme) => void;
  setOrigin: (o: string | null) => void;
  setArea: (a: Area) => void;
  select: (key: string | null) => void;
  setFilter: (f: string) => void;
};

let toastId = 0;
export const useUi = create<UiState>()((set) => ({
  view: 'site',
  setView: (view) => set({ view, selectedKey: null }),
  dialog: null,
  toast: null,
  openDialog: (dialog) => set({ dialog }),
  showToast: (t) => set({ toast: t ? { ...t, id: ++toastId } : null }),
  theme: 'dark',
  origin: null,
  area: 'local',
  selectedKey: null,
  filter: '',
  setTheme: (theme) => set({ theme }),
  setOrigin: (origin) => set({ origin, selectedKey: null }),
  setArea: (area) => set({ area, view: 'kv', selectedKey: null }),
  select: (selectedKey) => set({ selectedKey }),
  setFilter: (filter) => set({ filter }),
}));

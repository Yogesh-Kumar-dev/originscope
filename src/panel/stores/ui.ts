import { create } from 'zustand';
import type { Area } from '../../shared/types';

export type Theme = 'dark' | 'light';

type UiState = {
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

export const useUi = create<UiState>()((set) => ({
  theme: 'dark',
  origin: null,
  area: 'local',
  selectedKey: null,
  filter: '',
  setTheme: (theme) => set({ theme }),
  setOrigin: (origin) => set({ origin, selectedKey: null }),
  setArea: (area) => set({ area, selectedKey: null }),
  select: (selectedKey) => set({ selectedKey }),
  setFilter: (filter) => set({ filter }),
}));

import { create } from 'zustand';
import type { SiteInfo } from '../../shared/types';
import { readSiteInfo } from '../api';
import { useStorage } from './storage';
import { useUi } from './ui';

type State = {
  info: SiteInfo | null;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
};

export const useSite = create<State>()((set) => ({
  info: null,
  loading: false,
  error: null,
  load: async () => {
    const { origin } = useUi.getState();
    const frame = useStorage.getState().frames.find((f) => f.origin === origin) ?? useStorage.getState().frames[0];
    if (!frame) return;
    set({ loading: true, error: null });
    try {
      set({ info: await readSiteInfo(frame.frameId), loading: false });
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) });
    }
  },
}));

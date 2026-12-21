import { create } from 'zustand';
import type { FrameStorage } from '../../shared/types';
import { readAllFrames } from '../api';
import { useUi } from './ui';

type Status = 'idle' | 'loading' | 'ready' | 'error';

type StorageState = {
  frames: FrameStorage[];
  status: Status;
  error: string | null;
  refresh: () => Promise<void>;
};

export const useStorage = create<StorageState>()((set) => ({
  frames: [],
  status: 'idle',
  error: null,
  refresh: async () => {
    // Keep the old frames while loading so the table does not flash empty.
    set({ status: 'loading', error: null });
    try {
      const frames = await readAllFrames();
      set({ frames, status: 'ready' });
      keepOriginValid(frames);
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },
}));

/** Pick the top frame's origin when nothing is chosen or the choice is gone. */
function keepOriginValid(frames: FrameStorage[]) {
  const { origin, setOrigin } = useUi.getState();
  if (origin && frames.some((f) => f.origin === origin)) return;
  const top = frames.find((f) => f.frameId === 0) ?? frames[0];
  setOrigin(top ? top.origin : null);
}

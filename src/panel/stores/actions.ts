// Mutations. Each one writes to the page, refreshes, and offers an undo toast.

import type { Area } from '../../shared/types';
import { kvClear, kvRemove, kvSet } from '../api';
import { useStorage } from './storage';
import { useUi } from './ui';

function target() {
  const { origin, area } = useUi.getState();
  const frame = useStorage.getState().frames.find((f) => f.origin === origin);
  if (!frame) throw new Error('No frame selected.');
  return { frameId: frame.frameId, area, frame };
}

function previous(area: Area, key: string): string | undefined {
  const { frame } = target();
  const hit = frame[area].find(([k]) => k === key);
  return hit ? (hit[1] ?? '') : undefined;
}

async function guarded(fn: () => Promise<void>) {
  try {
    await fn();
    await useStorage.getState().refresh();
  } catch (e) {
    useUi.getState().showToast({ message: e instanceof Error ? e.message : String(e), error: true });
  }
}

/** Save a value. oldKey set and different from key means a rename. */
export function saveEntry(oldKey: string | null, key: string, value: string) {
  return guarded(async () => {
    const { frameId, area } = target();
    const before = previous(area, key);
    const oldValue = oldKey && oldKey !== key ? previous(area, oldKey) : undefined;
    await kvSet(frameId, area, key, value);
    if (oldKey && oldKey !== key) await kvRemove(frameId, area, oldKey);
    useUi.getState().select(key);
    useUi.getState().showToast({
      message: oldKey ? `Saved ${key}` : `Added ${key}`,
      undo: () =>
        guarded(async () => {
          if (before === undefined) await kvRemove(frameId, area, key);
          else await kvSet(frameId, area, key, before);
          if (oldKey && oldKey !== key && oldValue !== undefined) await kvSet(frameId, area, oldKey, oldValue);
        }),
    });
  });
}

export function deleteEntry(key: string) {
  return guarded(async () => {
    const { frameId, area } = target();
    const before = previous(area, key);
    await kvRemove(frameId, area, key);
    useUi.getState().select(null);
    useUi.getState().showToast({
      message: `Deleted ${key}`,
      undo:
        before === undefined
          ? undefined
          : () => guarded(() => kvSet(frameId, area, key, before)),
    });
  });
}

export function clearEntries() {
  return guarded(async () => {
    const { frameId, area } = target();
    const before = await kvClear(frameId, area);
    useUi.getState().select(null);
    useUi.getState().showToast({
      message: `Cleared ${area} storage (${before.length})`,
      undo: () =>
        guarded(async () => {
          for (const [k, v] of before) await kvSet(frameId, area, k, v);
        }),
    });
  });
}

import { useMemo } from 'react';
import type { FrameStorage, KvRow } from '../../shared/types';
import { byteSize, classify } from '../lib/classify';
import { useStorage } from './storage';
import { useUi } from './ui';

export type OriginOption = { origin: string; main: boolean };

/** One option per origin; frames of the same origin share storage. */
export function originOptions(frames: FrameStorage[]): OriginOption[] {
  const seen = new Set<string>();
  const out: OriginOption[] = [];
  for (const f of frames) {
    if (f.origin === 'null' || seen.has(f.origin)) continue;
    seen.add(f.origin);
    out.push({ origin: f.origin, main: f.frameId === 0 });
  }
  return out;
}

export function useOrigins(): OriginOption[] {
  const frames = useStorage((s) => s.frames);
  return useMemo(() => originOptions(frames), [frames]);
}

function toRows(entries: [string, string | null][]): KvRow[] {
  return entries.map(([key, raw]) => {
    const value = raw ?? '';
    return { key, value, type: classify(value), size: byteSize(value) };
  });
}

/** Rows for the chosen origin, for both areas, so the nav can show counts. */
export function useAreaRows() {
  const frames = useStorage((s) => s.frames);
  const origin = useUi((s) => s.origin);
  return useMemo(() => {
    const frame = frames.find((f) => f.origin === origin);
    return {
      local: toRows(frame?.local ?? []),
      session: toRows(frame?.session ?? []),
      error: frame?.error,
    };
  }, [frames, origin]);
}

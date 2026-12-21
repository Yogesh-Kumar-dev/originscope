// The panel's only door to the inspected page. UI code calls these functions
// and never touches chrome.scripting directly, so the calls stay in one place.

import type { Area, FrameStorage } from '../shared/types';
import { readStorage, removeItem, setItem } from './page-fns';

export const inspectedTabId = chrome.devtools.inspectedWindow.tabId;

/** Read local and session storage from every frame of the inspected tab. */
export async function readAllFrames(tabId = inspectedTabId): Promise<FrameStorage[]> {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: readStorage,
  });
  return results.map((r) => ({
    frameId: r.frameId,
    ...(r.result as Omit<FrameStorage, 'frameId'>),
  }));
}

type Result = { ok: true } | { ok: false; error: string };

async function runInFrame(frameId: number, func: (...a: any[]) => Result, args: unknown[]): Promise<void> {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: inspectedTabId, frameIds: [frameId] },
    func,
    args,
  });
  const r = res?.result as Result | undefined;
  if (!r) throw new Error('The frame did not respond.');
  if (!r.ok) throw new Error(r.error);
}

export const kvSet = (frameId: number, area: Area, key: string, value: string) =>
  runInFrame(frameId, setItem, [area, key, value]);

export const kvRemove = (frameId: number, area: Area, key: string) =>
  runInFrame(frameId, removeItem, [area, key]);

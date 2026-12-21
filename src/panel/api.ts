// The panel's only door to the inspected page. UI code calls these functions
// and never touches chrome.scripting directly, so the calls stay in one place.

import type { Area, FrameStorage, IdbDatabase, IdbRecord, Tagged } from '../shared/types';
import { idbCall } from './page-idb';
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

async function idb<T>(frameId: number, req: Record<string, unknown>): Promise<T> {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: inspectedTabId, frameIds: [frameId] },
    func: idbCall,
    args: [req],
  });
  const r = res?.result as ({ ok: true } & T) | { ok: false; error: string } | undefined;
  if (!r) throw new Error('The frame did not respond.');
  if (!r.ok) throw new Error(r.error);
  return r;
}

export const idbList = (f: number) => idb<{ databases: IdbDatabase[] }>(f, { op: 'list' });
export const idbRecords = (f: number, db: string, store: string, offset: number, limit: number) =>
  idb<{ records: IdbRecord[]; total: number }>(f, { op: 'records', db, store, offset, limit });
export const idbPut = (f: number, db: string, store: string, value: Tagged, key?: Tagged) =>
  idb<{ key: Tagged }>(f, { op: 'put', db, store, value, key });
export const idbDelete = (f: number, db: string, store: string, key: Tagged) =>
  idb<object>(f, { op: 'delete', db, store, key });
export const idbClear = (f: number, db: string, store: string) => idb<object>(f, { op: 'clear', db, store });

// The panel's only door to the inspected page. UI code calls these functions
// and never touches chrome.scripting directly, so the calls stay in one place.

import type { FrameStorage } from '../shared/types';
import { readStorage } from './page-fns';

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

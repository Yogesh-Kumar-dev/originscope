// The panel's only door to the inspected page. UI code calls these functions
// and never touches chrome.scripting directly, so the calls stay in one place.

import type { FrameStorage } from '../shared/types';
import { bumpCounter, readStorage } from './page-fns';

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

export async function bumpCounterInTopFrame(tabId = inspectedTabId): Promise<number | undefined> {
  const [r] = await chrome.scripting.executeScript({
    target: { tabId },
    func: bumpCounter,
  });
  return r?.result;
}

/** Alternative path used by the spike: evaluate in the page's own world. */
export function evalInPage(expr: string): Promise<unknown> {
  return new Promise((resolve) => {
    chrome.devtools.inspectedWindow.eval(expr, (result, exception) =>
      resolve(exception ? { exception } : result),
    );
  });
}

/** Spike: what the running extension has really been granted. */
export async function grantedPermissions() {
  const m = chrome.runtime.getManifest();
  return {
    manifestPermissions: m.permissions,
    manifestHostPermissions: m.host_permissions,
    granted: await chrome.permissions.getAll(),
  };
}

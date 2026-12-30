import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Recent Chrome ignores the flag WXT uses to auto-load the extension.
  // Load .output/chrome-mv3-dev unpacked once; `pnpm dev` keeps it rebuilt.
  webExt: { disabled: true },
  manifest: {
    name: 'OriginScope',
    minimum_chrome_version: '116', // chrome.runtime.getContexts, used by the popup
    description:
      "View and manage a site's localStorage, sessionStorage, IndexedDB and cookies, in DevTools or its own window.",
    permissions: ['scripting', 'cookies'],
    // chrome.scripting (and later chrome.cookies) cannot touch a page without host
    // access; the spike confirmed it. Later hardening: optional per-site grants.
    host_permissions: ['<all_urls>'],
  },
});

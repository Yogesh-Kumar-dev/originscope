import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Recent Chrome ignores the flag WXT uses to auto-load the extension.
  // Load .output/chrome-mv3-dev unpacked once; `pnpm dev` keeps it rebuilt.
  webExt: { disabled: true },
  manifest: {
    name: 'OriginScope',
    description:
      "View and manage a site's localStorage, sessionStorage, IndexedDB and cookies from a DevTools panel.",
    permissions: ['scripting'],
    // Left out on purpose while we test whether chrome.scripting works from a
    // DevTools panel without all-sites access. Add '<all_urls>' back if it does not.
  },
});

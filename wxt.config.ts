import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'OriginScope',
    description:
      "View and manage a site's localStorage, sessionStorage, IndexedDB and cookies from a DevTools panel.",
    permissions: ['scripting'],
    host_permissions: ['<all_urls>'],
  },
});

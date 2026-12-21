import { useEffect } from 'react';
import { Dialogs } from '../../src/panel/components/Dialogs';
import { ToastHost } from '../../src/panel/components/ToastHost';
import { useLive } from '../../src/panel/stores/live';
import { ClipboardView } from '../../src/panel/components/ClipboardView';
import { useClipboard } from '../../src/panel/stores/clipboard';
import { CookiesView } from '../../src/panel/components/CookiesView';
import { onCookiesChanged } from '../../src/panel/api';
import { useCookies } from '../../src/panel/stores/cookies';
import { IdbView } from '../../src/panel/components/IdbView';
import { useIdb } from '../../src/panel/stores/idb';
import { Detail } from '../../src/panel/components/Detail';
import { SiteView } from '../../src/panel/components/SiteView';
import { useSite } from '../../src/panel/stores/site';
import { Nav } from '../../src/panel/components/Nav';
import { StorageTable } from '../../src/panel/components/StorageTable';
import { Toolbar } from '../../src/panel/components/Toolbar';
import { currentTheme, onNavigated, onThemeChange } from '../../src/panel/lib/devtools';
import { useStorage } from '../../src/panel/stores/storage';
import { useUi } from '../../src/panel/stores/ui';
import '../../src/panel/styles/theme.css';
import '../../src/panel/styles/app.css';

export function App() {
  const theme = useUi((s) => s.theme);
  const status = useStorage((s) => s.status);
  const error = useStorage((s) => s.error);
  const view = useUi((s) => s.view);

  useEffect(() => {
    useUi.getState().setTheme(currentTheme());
    onThemeChange((t) => useUi.getState().setTheme(t));
    const refresh = () => {
      // IndexedDB and cookies need the frame list (which origin, which URL), so they wait for it.
      void useStorage.getState().refresh().then(() => {
        void useIdb.getState().loadDbs();
        void useCookies.getState().load();
        void useSite.getState().load();
      });
      void useLive.getState().reinject();
      void useClipboard.getState().reinject();
    };
    refresh();
    // Cookies change on their own (the page, other tabs): refresh shortly after a burst of changes.
    let t: ReturnType<typeof setTimeout>;
    const offCookies = onCookiesChanged(() => { clearTimeout(t); t = setTimeout(() => void useCookies.getState().load(), 200); });
    const offNav = onNavigated(refresh);
    return () => { clearTimeout(t); offCookies(); offNav(); };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app">
      <Nav />
      <div className="main">
        {view === 'idb' ? (
          <IdbView />
        ) : view === 'cookies' ? (
          <CookiesView />
        ) : view === 'clipboard' ? (
          <ClipboardView />
        ) : view === 'site' ? (
          <SiteView />
        ) : (
          <>
            <Toolbar />
            <div className="body">
              <div className="tablewrap">
                {status === 'error' ? <div className="error">{error}</div> : <StorageTable />}
              </div>
              <Detail />
            </div>
          </>
        )}
      </div>
      <Dialogs />
      <ToastHost />
    </div>
  );
}

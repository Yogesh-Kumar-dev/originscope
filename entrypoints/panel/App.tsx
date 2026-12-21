import { useEffect } from 'react';
import { Dialogs } from '../../src/panel/components/Dialogs';
import { ToastHost } from '../../src/panel/components/ToastHost';
import { IdbView } from '../../src/panel/components/IdbView';
import { useIdb } from '../../src/panel/stores/idb';
import { Detail } from '../../src/panel/components/Detail';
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
      void useStorage.getState().refresh();
      void useIdb.getState().loadDbs().catch(() => undefined);
    };
    refresh();
    return onNavigated(refresh);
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

import { useEffect, useState } from 'react';
import { Icon } from '../../src/panel/components/Icon';
import { plural, type Section } from '../../src/panel/lib/launch';
import { type Mode, openFullView, type Page, readPage, savedMode, saveMode } from './launcher';

const ROWS: { section: Section; label: string; unit: string }[] = [
  { section: 'local', label: 'Local storage', unit: 'key' },
  { section: 'session', label: 'Session storage', unit: 'key' },
  { section: 'idb', label: 'IndexedDB', unit: 'database' },
  { section: 'cookies', label: 'Cookies', unit: 'cookie' },
];
const MODES: { mode: Mode; label: string }[] = [{ mode: 'window', label: 'Window' }, { mode: 'tab', label: 'Tab' }];

export function Popup() {
  const [page, setPage] = useState<Page | null | undefined>(undefined); // undefined = still reading
  const [mode, setMode] = useState(savedMode);
  const [error, setError] = useState('');

  useEffect(() => { void readPage().then(setPage, () => setPage(null)); }, []);

  const open = async (section: Section) => {
    if (!page) return;
    try {
      await openFullView(page.tab, section, mode);
      window.close();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <header>
        <img src="/icon/48.png" alt="" width="28" height="28" />
        <div>
          <h1>OriginScope</h1>
          <p title={page?.label}>{page ? page.label : page === null ? 'Not available here' : 'Reading page…'}</p>
        </div>
      </header>
      {page === null ? (
        <div className="blocked">
          <Icon name="blocked" size={20} />
          <div>
            <h2>Can't read storage on this page</h2>
            <p>Chrome blocks extensions on its own pages and on the Web Store. Switch to a website and click the icon again.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="rows">
            {ROWS.map(({ section, label, unit }) => {
              const n = page?.counts[section];
              return (
                <button key={section} disabled={!page} onClick={() => void open(section)}>
                  <Icon name={section} />
                  <span className="label">{label}</span>
                  <span className="count">{typeof n === 'number' ? plural(n, unit) : ''}</span>
                  <Icon name="chevron" size={14} />
                </button>
              );
            })}
          </div>
          <div className="open-in">
            <span id="open-in">Open in</span>
            <div role="group" aria-labelledby="open-in">
              {MODES.map((m) => (
                <button key={m.mode} aria-pressed={mode === m.mode} onClick={() => { setMode(m.mode); saveMode(m.mode); }}>
                  <Icon name={m.mode} size={14} />{m.label}
                </button>
              ))}
            </div>
          </div>
          <footer role={error ? 'alert' : undefined}>{error || 'Also in DevTools, under the OriginScope tab'}</footer>
        </>
      )}
    </>
  );
}

import type { Area } from '../../shared/types';
import { useAreaRows } from '../stores/selectors';
import { useClipboard } from '../stores/clipboard';
import { useCookies } from '../stores/cookies';
import { useIdb } from '../stores/idb';
import { useLive } from '../stores/live';
import { useSite } from '../stores/site';
import { useUi } from '../stores/ui';
import { UsageBar } from './SiteView';

const ITEMS: { area: Area; label: string }[] = [
  { area: 'local', label: 'Local Storage' },
  { area: 'session', label: 'Session Storage' },
];

export function Nav() {
  const area = useUi((s) => s.area);
  const setArea = useUi((s) => s.setArea);
  const rows = useAreaRows();
  const view = useUi((s) => s.view);
  const { dbs, sel } = useIdb();
  const clip = useClipboard((s) => s.on ? s.items.length : null);
  const live = useLive((s) => s.on);
  const cookieCount = useCookies((s) => s.cookies.length);
  const site = useSite((s) => s.info);
  return (
    <nav className="nav">
      <button className="sitecard" aria-current={view === 'site'} onClick={() => useUi.getState().setView('site')} title={site?.href}>
        <span className="host">{site ? `${site.isSecureContext ? 'Secure' : 'Not secure'} · ${site.origin.replace(/^https?:\/\//, '')}` : 'Site info'}</span>
        {site && <UsageBar usage={site.usage} quota={site.quota} />}
      </button>
      <h4>Web storage</h4>
      {ITEMS.map((i) => (
        <button key={i.area} aria-current={view === 'kv' && area === i.area} onClick={() => setArea(i.area)}>
          <span>{i.label}</span>
          <span className="count">{rows[i.area].length}</span>
        </button>
      ))}
      <button aria-current={view === 'cookies'} onClick={() => useUi.getState().setView('cookies')}>
        <span>Cookies</span><span className="count">{cookieCount}</span>
      </button>
      <h4>IndexedDB</h4>
      <button aria-current={view === 'idb' && !sel} onClick={() => useUi.getState().setView('idb')}>
        <span>Databases</span><span className="count">{dbs.length}</span>
      </button>
      {dbs.map((d) => (
        <div key={d.name}>
          <div className="dbname" title={d.name}>{d.name} <span className="count">v{d.version}</span></div>
          {d.stores.map((st) => (
            <button key={st.name} className="store" aria-current={view === 'idb' && sel?.db === d.name && sel.store === st.name}
              onClick={() => { useUi.getState().setView('idb'); void useIdb.getState().selectStore(d.name, st.name); }}>
              <span>{st.name}</span><span className="count">{st.count}</span>
            </button>
          ))}
        </div>
      ))}
      <h4>Tools</h4>
      <button aria-current={view === 'clipboard'} onClick={() => useUi.getState().setView('clipboard')}>
        <span>Clipboard history</span><span className="count">{clip === null ? 'off' : clip}</span>
      </button>
      <div className="live">
        <label title="Watches the page for storage writes. It wraps the page's own Storage and IndexedDB write methods while on.">
          <input type="checkbox" checked={live} onChange={() => void useLive.getState().toggle()} /> Live updates
        </label>
      </div>
    </nav>
  );
}

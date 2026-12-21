import type { Area } from '../../shared/types';
import { useAreaRows } from '../stores/selectors';
import { useIdb } from '../stores/idb';
import { useUi } from '../stores/ui';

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
  return (
    <nav className="nav">
      <h4>Web storage</h4>
      {ITEMS.map((i) => (
        <button key={i.area} aria-current={view === 'kv' && area === i.area} onClick={() => setArea(i.area)}>
          <span>{i.label}</span>
          <span className="count">{rows[i.area].length}</span>
        </button>
      ))}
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
    </nav>
  );
}

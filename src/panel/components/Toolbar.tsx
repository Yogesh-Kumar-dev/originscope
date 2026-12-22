import { exportWebStorage, importWebStorage } from '../stores/io';
import { useAreaRows, useOrigins } from '../stores/selectors';
import { useStorage } from '../stores/storage';
import { useUi } from '../stores/ui';

export function Toolbar() {
  const origins = useOrigins();
  const area = useUi((s) => s.area);
  const count = useAreaRows()[area].length;
  const origin = useUi((s) => s.origin);
  const setOrigin = useUi((s) => s.setOrigin);
  const filter = useUi((s) => s.filter);
  const setFilter = useUi((s) => s.setFilter);
  const refresh = useStorage((s) => s.refresh);
  const loading = useStorage((s) => s.status === 'loading');
  return (
    <div className="toolbar">
      <strong>{area === 'local' ? 'Local' : 'Session'} Storage · {count}</strong>
      <select value={origin ?? ''} onChange={(e) => setOrigin(e.target.value)} aria-label="Origin">
        {origins.map((o) => (
          <option key={o.origin} value={o.origin}>
            {o.origin}
            {o.main ? '' : ' (frame)'}
          </option>
        ))}
      </select>
      <input
        placeholder="Filter keys and values"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'edit', key: null })}>Add</button>
      <button className="btn" onClick={exportWebStorage}>Export</button>
      <button className="btn" onClick={() => void importWebStorage()}>Import</button>
      <button className="btn danger" disabled={count === 0} onClick={() => useUi.getState().openDialog({ kind: 'kv-clear' })}>Clear all</button>
      <button className="btn" onClick={() => void refresh()} disabled={loading}>
        {loading ? 'Loading' : 'Refresh'}
      </button>
    </div>
  );
}

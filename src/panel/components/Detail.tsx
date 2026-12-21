import { formatBytes, prettyValue } from '../lib/classify';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';

export function Detail() {
  const area = useUi((s) => s.area);
  const selectedKey = useUi((s) => s.selectedKey);
  const rows = useAreaRows()[area];
  const row = rows.find((r) => r.key === selectedKey);
  if (!row) return <aside className="detail"><div className="empty">Select an entry to see its value.</div></aside>;
  return (
    <aside className="detail">
      <h3>{row.key}</h3>
      <div className="actions left">
        <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'edit', key: row.key })}>Edit</button>
        <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'delete', key: row.key })}>Delete</button>
      </div>
      <div className="meta">{row.type} · {formatBytes(row.size)}</div>
      <pre>{prettyValue(row.value, row.type)}</pre>
    </aside>
  );
}

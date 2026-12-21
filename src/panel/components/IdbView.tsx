import { useEffect } from 'react';
import { brief, idOf, pretty } from '../lib/tagged';
import { exportIdb, importIdb } from '../stores/io';
import { PAGE_SIZE, useIdb } from '../stores/idb';
import { useUi } from '../stores/ui';

export function IdbView() {
  const origin = useUi((s) => s.origin);
  const { dbs, sel, records, total, offset, selectedId, loading, error } = useIdb();
  const store = dbs.find((d) => d.name === sel?.db)?.stores.find((s) => s.name === sel?.store);

  useEffect(() => { if (origin) void useIdb.getState().loadDbs(); }, [origin]);

  const rec = records.find((r) => idOf(r.key) === selectedId);
  const from = total === 0 ? 0 : offset + 1;
  const to = offset + records.length;

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>{sel ? `${sel.db} / ${sel.store}` : 'IndexedDB'}</strong>
        {store && (
          <span className="meta" style={{ margin: 0 }}>
            {store.keyPath ? `keyPath: ${JSON.stringify(store.keyPath)}` : store.autoIncrement ? 'auto-increment' : 'out-of-line keys'}
            {store.indexes.length ? ` · indexes: ${store.indexes.map((i) => i.name).join(', ')}` : ''}
          </span>
        )}
        <span className="spacer" />
        {store && (
          <>
            <span className="meta" style={{ margin: 0 }}>{from}–{to} of {total}</span>
            <button className="btn" disabled={offset === 0 || loading} onClick={() => void useIdb.getState().page(Math.max(0, offset - PAGE_SIZE))}>Prev</button>
            <button className="btn" disabled={to >= total || loading} onClick={() => void useIdb.getState().page(offset + PAGE_SIZE)}>Next</button>
            <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'idb-edit', key: null })}>Add</button>
            <button className="btn" disabled={total === 0} onClick={() => void exportIdb()}>Export</button>
            <button className="btn" onClick={() => void importIdb()}>Import</button>
            <button className="btn danger" disabled={total === 0} onClick={() => useUi.getState().openDialog({ kind: 'idb-clear' })}>Clear</button>
          </>
        )}
        <button className="btn" disabled={loading} onClick={() => void useIdb.getState().loadDbs()}>{loading ? 'Loading' : 'Refresh'}</button>
      </div>
      <div className="body">
        <div className="tablewrap">
          {error ? <div className="error">{error}</div>
            : !sel ? <div className="empty">{dbs.length ? 'Pick an object store on the left.' : 'No IndexedDB databases on this origin.'}</div>
            : records.length === 0 ? <div className="empty">This store is empty.</div>
            : (
              <table className="idb-table">
                <thead><tr><th>Key</th><th>Value</th></tr></thead>
                <tbody>
                  {records.map((r) => {
                    const id = idOf(r.key);
                    return (
                      <tr key={id} aria-selected={id === selectedId} onClick={() => useIdb.getState().selectRecord(id)}>
                        <td>{brief(r.key)}{r.readOnly ? ' 🔒' : ''}</td>
                        <td>{JSON.stringify(r.value)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
        </div>
        <aside className="detail">
          {!rec ? <div className="empty">Select a record to see its value.</div> : (
            <>
              <h3>{brief(rec.key)}</h3>
              <div className="actions left">
                <button className="btn" disabled={rec.readOnly} onClick={() => useUi.getState().openDialog({ kind: 'idb-edit', key: idOf(rec.key) })}>Edit</button>
                <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'idb-delete', key: idOf(rec.key) })}>Delete</button>
              </div>
              {rec.readOnly && <div className="meta">Read-only: it holds a value that cannot be written back faithfully (a Blob over 1 MB or a function).</div>}
              <pre>{pretty(rec.value)}</pre>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

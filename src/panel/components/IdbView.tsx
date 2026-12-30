import { Fragment, useEffect } from 'react';
import { brief, idOf, pretty, typeOf } from '../lib/tagged';
import { exportIdb, importIdb } from '../stores/io';
import { PAGE_SIZE, useIdb } from '../stores/idb';
import { useUi } from '../stores/ui';
import { Detail } from './Detail';
import { TypeTag } from './Tag';

export function IdbView() {
  const origin = useUi((s) => s.origin);
  const { dbs, sel, records, total, offset, selectedId, loading, error } = useIdb();
  const store = dbs.find((d) => d.name === sel?.db)?.stores.find((s) => s.name === sel?.store);

  useEffect(() => { if (origin) void useIdb.getState().loadDbs(); }, [origin]);

  const from = total === 0 ? 0 : offset + 1;
  const to = offset + records.length;

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>IndexedDB</strong>
        {dbs.length > 0 && (
          <select aria-label="Object store" value={sel ? JSON.stringify([sel.db, sel.store]) : ''}
            onChange={(e) => { const [db, name] = JSON.parse(e.target.value) as [string, string]; void useIdb.getState().selectStore(db, name); }}>
            <option value="" disabled>Pick an object store</option>
            {dbs.map((d) => (
              <optgroup key={d.name} label={`${d.name} (v${d.version})`}>
                {d.stores.map((s) => (
                  <option key={s.name} value={JSON.stringify([d.name, s.name])}>{d.name} / {s.name} ({s.count})</option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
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
            : !sel ? <div className="empty">{dbs.length ? 'Pick an object store above.' : 'No IndexedDB databases on this origin.'}</div>
            : records.length === 0 ? <div className="empty">This store is empty.</div>
            : (
              <table className="idb-table">
                <thead><tr><th>Key</th><th>Value</th><th>Type</th></tr></thead>
                <tbody>
                  {records.map((r) => {
                    const id = idOf(r.key);
                    const open = id === selectedId;
                    return (
                      <Fragment key={id}>
                        <tr aria-selected={open} onClick={() => useIdb.getState().selectRecord(open ? null : id)}>
                          <td>{brief(r.key)}{r.readOnly ? ' 🔒' : ''}</td>
                          <td>{JSON.stringify(r.value)}</td>
                          <td><TypeTag type={typeOf(r.value)} /></td>
                        </tr>
                        {open && (
                          <Detail cols={3} text={pretty(r.value)}
                            meta={r.readOnly ? 'Read-only: it holds a value that cannot be written back faithfully (a Blob over 1 MB or a function).' : brief(r.key)}>
                            <button className="btn" disabled={r.readOnly} onClick={() => useUi.getState().openDialog({ kind: 'idb-edit', key: id })}>Edit</button>
                            <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'idb-delete', key: id })}>Delete</button>
                          </Detail>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
        </div>
      </div>
    </div>
  );
}

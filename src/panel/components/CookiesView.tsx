import { useEffect, useMemo } from 'react';
import { byteSize, formatBytes } from '../lib/classify';
import { exportCookies, importCookies } from '../stores/io';
import { cookieId, useCookies } from '../stores/cookies';
import { useUi } from '../stores/ui';

const fmtExpiry = (c: { session: boolean; expirationDate?: number }) =>
  c.session || c.expirationDate === undefined ? 'Session' : new Date(c.expirationDate * 1000).toISOString().replace('T', ' ').slice(0, 16);

export function CookiesView() {
  const origin = useUi((s) => s.origin);
  const filter = useUi((s) => s.filter);
  const { cookies, url, selectedId, loading, error } = useCookies();

  useEffect(() => { void useCookies.getState().load(); }, [origin]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return cookies.filter((c) => !q || c.name.toLowerCase().includes(q) || c.value.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q));
  }, [cookies, filter]);
  const sel = cookies.find((c) => cookieId(c) === selectedId);

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>Cookies</strong>
        <span className="meta" style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 360 }} title={url ?? ''}>{url ?? ''}</span>
        <input placeholder="Filter name, value, domain" value={filter} onChange={(e) => useUi.getState().setFilter(e.target.value)} />
        <button className="btn" disabled={!url} onClick={() => useUi.getState().openDialog({ kind: 'cookie-edit', id: null })}>Add</button>
        <button className="btn" disabled={!url || cookies.length === 0} onClick={exportCookies}>Export</button>
        <button className="btn" disabled={!url} onClick={() => void importCookies()}>Import</button>
        <button className="btn" disabled={loading} onClick={() => void useCookies.getState().load()}>{loading ? 'Loading' : 'Refresh'}</button>
      </div>
      <div className="body">
        <div className="tablewrap">
          {error ? <div className="error">{error}</div>
            : !url ? <div className="empty">Cookies are only available for http and https pages.</div>
            : rows.length === 0 ? <div className="empty">No cookies for this page.</div>
            : (
              <table className="cookie-table">
                <thead><tr><th>Name</th><th>Value</th><th>Domain</th><th>Path</th><th>Expires</th><th>Size</th><th>Flags</th></tr></thead>
                <tbody>
                  {rows.map((c) => {
                    const id = cookieId(c);
                    return (
                      <tr key={id} aria-selected={id === selectedId} onClick={() => useCookies.getState().select(id)}>
                        <td>{c.name}</td>
                        <td>{c.value}</td>
                        <td>{c.domain}</td>
                        <td>{c.path}</td>
                        <td>{fmtExpiry(c)}</td>
                        <td>{formatBytes(byteSize(c.name + c.value))}</td>
                        <td>{[c.httpOnly && 'HttpOnly', c.secure && 'Secure', c.sameSite !== 'unspecified' && `SameSite=${c.sameSite}`].filter(Boolean).join(' ')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
        </div>
        <aside className="detail">
          {!sel ? <div className="empty">Select a cookie to see its value.</div> : (
            <>
              <h3>{sel.name}</h3>
              <div className="actions left">
                <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'cookie-edit', id: cookieId(sel) })}>Edit</button>
                <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'cookie-delete', id: cookieId(sel) })}>Delete</button>
              </div>
              <div className="meta">
                {sel.domain}{sel.path} · {fmtExpiry(sel)}<br />
                {sel.hostOnly ? 'host-only' : 'domain cookie'}{sel.httpOnly ? ' · HttpOnly' : ''}{sel.secure ? ' · Secure' : ''} · SameSite={sel.sameSite}
                {sel.partitionKey ? ' · partitioned' : ''}
              </div>
              <pre>{sel.value}</pre>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

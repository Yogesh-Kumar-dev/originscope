import { Fragment, useEffect, useMemo } from 'react';
import { byteSize, classify, formatBytes, prettyValue } from '../lib/classify';
import { exportCookies, importCookies } from '../stores/io';
import { cookieId, useCookies } from '../stores/cookies';
import { useUi } from '../stores/ui';
import { Detail } from './Detail';
import { Tag } from './Tag';

const fmtExpiry = (c: { session: boolean; expirationDate?: number }) =>
  c.session || c.expirationDate === undefined ? 'Session' : new Date(c.expirationDate * 1000).toISOString().replace('T', ' ').slice(0, 16);

// SameSite=None is the permissive setting, so it gets the warning colour.
const SAME_SITE = {
  strict: { label: 'Strict', tone: 'purple' },
  lax: { label: 'Lax', tone: 'purple' },
  no_restriction: { label: 'None', tone: 'orange' },
} as const;

export function CookiesView() {
  const origin = useUi((s) => s.origin);
  const filter = useUi((s) => s.filter);
  const { cookies, url, selectedId, loading, error } = useCookies();

  useEffect(() => { void useCookies.getState().load(); }, [origin]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return cookies.filter((c) => !q || c.name.toLowerCase().includes(q) || c.value.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q));
  }, [cookies, filter]);

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>Cookies · {cookies.length}</strong>
        <span className="meta" style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 360 }} title={url ?? ''}>{url ?? ''}</span>
        <input placeholder="Filter name, value, domain" value={filter} onChange={(e) => useUi.getState().setFilter(e.target.value)} />
        <button className="btn" disabled={!url} onClick={() => useUi.getState().openDialog({ kind: 'cookie-edit', id: null })}>Add</button>
        <button className="btn" disabled={!url || cookies.length === 0} onClick={exportCookies}>Export</button>
        <button className="btn" disabled={!url} onClick={() => void importCookies()}>Import</button>
        <button className="btn danger" disabled={cookies.length === 0} onClick={() => useUi.getState().openDialog({ kind: 'cookie-clear' })}>Clear all</button>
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
                    const open = id === selectedId;
                    return (
                      <Fragment key={id}>
                        <tr aria-selected={open} onClick={() => useCookies.getState().select(open ? null : id)}>
                          <td>{c.name}</td>
                          <td>{c.value}</td>
                          <td>{c.domain}</td>
                          <td>{c.path}</td>
                          <td>{fmtExpiry(c)}</td>
                          <td>{formatBytes(byteSize(c.name + c.value))}</td>
                          <td>
                            {c.httpOnly && <Tag tone="green">HttpOnly</Tag>}
                            {c.secure && <Tag tone="blue">Secure</Tag>}
                            {c.sameSite !== 'unspecified' && <Tag tone={SAME_SITE[c.sameSite].tone} title={`SameSite=${c.sameSite}`}>{SAME_SITE[c.sameSite].label}</Tag>}
                          </td>
                        </tr>
                        {open && (
                          <Detail cols={7} text={prettyValue(c.value, classify(c.value))} copy={c.value} meta={<>
                            {c.domain}{c.path} · {fmtExpiry(c)} · {c.hostOnly ? 'host-only' : 'domain cookie'}{c.httpOnly ? ' · HttpOnly' : ''}{c.secure ? ' · Secure' : ''} · SameSite={c.sameSite}
                            {c.partitionKey ? ' · partitioned' : ''}
                          </>}>
                            <button className="btn" onClick={() => useUi.getState().openDialog({ kind: 'cookie-edit', id })}>Edit</button>
                            <button className="btn danger" onClick={() => useUi.getState().openDialog({ kind: 'cookie-delete', id })}>Delete</button>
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

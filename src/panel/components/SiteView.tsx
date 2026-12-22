import type { ReactNode } from 'react';
import { formatBytes } from '../lib/classify';
import { useCookies } from '../stores/cookies';
import { useIdb } from '../stores/idb';
import { useAreaRows } from '../stores/selectors';
import { useSite } from '../stores/site';
import { useStorage } from '../stores/storage';

const yn = (b: boolean | null) => (b === null ? 'unknown' : b ? 'yes' : 'no');

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="site-sec">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v === '' ? '-' : v}</dd></div>
      ))}
    </dl>
  );
}

export function UsageBar({ usage, quota }: { usage: number | null; quota: number | null }) {
  if (usage === null || !quota) return <span className="meta" style={{ margin: 0 }}>usage unknown</span>;
  const pct = (usage / quota) * 100;
  return (
    <span className="usage" title={`${formatBytes(usage)} of ${formatBytes(quota)}`}>
      <span className="bar"><span style={{ width: `${Math.max(pct, pct > 0 ? 1 : 0)}%` }} /></span>
      <span>{formatBytes(usage)}</span>
    </span>
  );
}

export function SiteView() {
  const { info, loading, error } = useSite();
  const frames = useStorage((s) => s.frames);
  const storageError = useStorage((s) => (s.status === 'error' ? s.error : null));
  const rows = useAreaRows();
  const cookies = useCookies((s) => s.cookies);
  const dbs = useIdb((s) => s.dbs);

  const localBytes = rows.local.reduce((n, r) => n + r.size, 0);
  const sessionBytes = rows.session.reduce((n, r) => n + r.size, 0);
  const httpOnly = cookies.filter((c) => c.httpOnly).length;
  const insecure = cookies.filter((c) => !c.secure).length;
  const sessionOnly = cookies.filter((c) => c.session).length;
  const sameSite = (v: string) => cookies.filter((c) => c.sameSite === v).length;
  const records = dbs.reduce((n, d) => n + d.stores.reduce((m, s) => m + s.count, 0), 0);

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>Site info</strong>
        <span className="spacer" />
        <button className="btn" onClick={() => void useSite.getState().load()} disabled={loading}>{loading ? 'Loading' : 'Refresh'}</button>
      </div>
      <div className="siteview">
        {(error ?? storageError) && <div className="error">{error ?? storageError}</div>}
        {!info && !error && !storageError && <div className="empty">Loading</div>}
        {info && (
          <>
            <Section title="Page">
              <Facts rows={[
                ['Title', info.title],
                ['URL', info.href],
                ['Origin', info.origin],
                ['Secure context', yn(info.isSecureContext)],
                ['Cross-origin isolated', yn(info.crossOriginIsolated)],
                ['Frame', info.isTopFrame ? 'top frame' : 'embedded frame'],
                ['Referrer', info.referrer],
                ['Ready state', info.readyState],
                ['Type, charset, language', [info.contentType, info.charset, info.lang].filter(Boolean).join(', ')],
                ['Web app manifest', info.manifest ?? 'none'],
                ['Frames on this tab', String(frames.length)],
              ]} />
            </Section>
            <Section title="Storage quota">
              <UsageBar usage={info.usage} quota={info.quota} />
              <Facts rows={[
                ['Used / quota', info.usage !== null && info.quota ? `${formatBytes(info.usage)} of ${formatBytes(info.quota)}` : 'unknown'],
                ['Persistent (not cleared under pressure)', yn(info.persisted)],
                ...Object.entries(info.usageDetails ?? {}).map(([k, v]) => [`  ${k}`, formatBytes(v)] as [string, ReactNode]),
              ]} />
              <p className="meta">The browser's estimate for the whole origin. It is approximate and can include data this panel does not list.</p>
            </Section>
            <Section title="What is stored">
              <Facts rows={[
                ['Local storage', `${rows.local.length} items, ${formatBytes(localBytes)}`],
                ['Session storage', `${rows.session.length} items, ${formatBytes(sessionBytes)}`],
                ['IndexedDB', `${dbs.length} databases, ${records} records`],
                ['Cookies', `${cookies.length} (${sessionOnly} session, ${cookies.length - sessionOnly} persistent)`],
                ['Cookie flags', `${httpOnly} HttpOnly, ${insecure} without Secure, SameSite: ${sameSite('strict')} strict, ${sameSite('lax')} lax, ${sameSite('no_restriction')} none`],
                ['Cookies readable by page scripts', info.jsVisibleCookies === null ? 'unknown' : String(info.jsVisibleCookies)],
              ]} />
            </Section>
            <Section title="Service workers">
              {info.serviceWorkers === null ? <p className="meta">Not available in this frame.</p>
                : info.serviceWorkers.length === 0 ? <p className="meta">None registered.</p>
                : <table className="plain"><thead><tr><th>Scope</th><th>Script</th><th>State</th></tr></thead><tbody>
                    {info.serviceWorkers.map((w) => (
                      <tr key={w.scope}><td>{w.scope}</td><td>{w.scriptURL}</td><td>{w.state}{w.waiting ? ' (update waiting)' : ''}</td></tr>
                    ))}
                  </tbody></table>}
            </Section>
            <Section title="Cache Storage">
              {info.caches === null ? <p className="meta">Not available in this frame.</p>
                : info.caches.length === 0 ? <p className="meta">No caches.</p>
                : <table className="plain"><thead><tr><th>Cache</th><th>Entries</th></tr></thead><tbody>
                    {info.caches.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.entries}</td></tr>)}
                  </tbody></table>}
            </Section>
            {info.errors.length > 0 && (
              <Section title="Not readable">
                <ul className="meta">{info.errors.map((e) => <li key={e}>{e}</li>)}</ul>
              </Section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

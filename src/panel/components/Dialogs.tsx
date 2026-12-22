import { useEffect, useState } from 'react';
import { clearEntries, deleteEntry, saveEntry } from '../stores/actions';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';
import { prettyValue } from '../lib/classify';
import { brief, idOf, pretty } from '../lib/tagged';
import { useIdb } from '../stores/idb';
import type { ImportPlan } from '../stores/ui';
import { useUndoable } from '../lib/useUndoable';
import { type CookieDraft, type SameSite } from '../api';
import { cookieId, draftOf, useCookies } from '../stores/cookies';

export function Dialogs() {
  const dialog = useUi((s) => s.dialog);
  if (!dialog) return null;
  switch (dialog.kind) {
    case 'edit': return <EditModal editKey={dialog.key} />;
    case 'delete': return <ConfirmDelete keyName={dialog.key} />;
    case 'kv-clear': return <KvClearConfirm />;
    case 'cookie-clear': return <CookieClearConfirm />;
    case 'idb-edit': return <IdbEditModal keyId={dialog.key} />;
    case 'idb-delete': return <IdbConfirm mode="delete" keyId={dialog.key} />;
    case 'idb-clear': return <IdbConfirm mode="clear" />;
    case 'cookie-edit': return <CookieModal id={dialog.id} />;
    case 'cookie-delete': return <CookieConfirm id={dialog.id} />;
    case 'import': return <ImportConfirm plan={dialog.plan} />;
  }
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

function EditModal({ editKey }: { editKey: string | null }) {
  const area = useUi((s) => s.area);
  const close = () => useUi.getState().openDialog(null);
  const rows = useAreaRows()[area];
  const existing = editKey === null ? undefined : rows.find((r) => r.key === editKey);
  const k = useUndoable(editKey ?? '');
  const v = useUndoable(existing ? prettyValue(existing.value, existing.type) : '');
  const key = k.value;
  const value = v.value;
  const [isJson, setIsJson] = useState(existing ? existing.type === 'JSON' || existing.type === 'array' : false);

  const jsonError = (() => {
    if (!isJson) return null;
    try { JSON.parse(value); return null; } catch (e) { return String(e); }
  })();
  const clash = key !== editKey && rows.some((r) => r.key === key);
  const invalid = !key || !!jsonError || clash;

  const save = () => {
    if (invalid) return;
    // JSON values are stored compact; the pretty form is only for editing.
    void saveEntry(editKey, key, isJson ? JSON.stringify(JSON.parse(value)) : value);
    close();
  };

  return (
    <Shell title={editKey === null ? 'Add entry' : 'Edit entry'} onClose={close}>
      <label>Key<input autoFocus value={key} onChange={(e) => k.setValue(e.target.value)} onKeyDown={k.onKeyDown} /></label>
      {clash && <div className="error-text">An entry with this key already exists.</div>}
      <label>Value<textarea rows={10} value={value} onChange={(e) => v.setValue(e.target.value)} onKeyDown={v.onKeyDown} spellCheck={false} /></label>
      <label className="check"><input type="checkbox" checked={isJson} onChange={(e) => setIsJson(e.target.checked)} /> Treat as JSON (validate, store compact)</label>
      {jsonError && <div className="error-text">{jsonError}</div>}
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn primary" disabled={invalid} onClick={save}>Save</button>
      </div>
    </Shell>
  );
}

function ConfirmDelete({ keyName }: { keyName: string }) {
  const close = () => useUi.getState().openDialog(null);
  return (
    <Shell title="Delete entry?" onClose={close}>
      <p>Delete <code>{keyName}</code> from this page's storage. You can undo right after.</p>
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn danger" autoFocus onClick={() => { void deleteEntry(keyName); close(); }}>Delete</button>
      </div>
    </Shell>
  );
}

type KeyType = 'string' | 'number' | 'auto';

function IdbEditModal({ keyId }: { keyId: string | null }) {
  const close = () => useUi.getState().openDialog(null);
  const { dbs, sel, records } = useIdb();
  const store = dbs.find((d) => d.name === sel?.db)?.stores.find((s) => s.name === sel?.store);
  const existing = keyId === null ? undefined : records.find((r) => idOf(r.key) === keyId);
  const needsKey = keyId === null && !!store && store.keyPath === null;

  const [keyType, setKeyType] = useState<KeyType>(store?.autoIncrement ? 'auto' : 'string');
  const kt = useUndoable('');
  const tx = useUndoable(existing ? pretty(existing.value) : '{\n  \n}');
  const keyText = kt.value;
  const text = tx.value;

  let parsed: unknown;
  let jsonError: string | null = null;
  try { parsed = JSON.parse(text); } catch (e) { jsonError = String(e); }

  const keyNum = Number(keyText);
  const keyError =
    !needsKey || keyType === 'auto' ? null
    : keyText === '' ? 'A key is required.'
    : keyType === 'number' && Number.isNaN(keyNum) ? 'Not a number.'
    : null;
  const keyClash = needsKey && keyType !== 'auto' && !keyError &&
    records.some((r) => idOf(r.key) === idOf(keyType === 'number' ? keyNum : keyText));
  const invalid = !!jsonError || !!keyError || keyClash;

  const save = () => {
    if (invalid) return;
    const key = !needsKey || keyType === 'auto' ? undefined : keyType === 'number' ? keyNum : keyText;
    void useIdb.getState().put(parsed, key ?? (existing ? existing.key : undefined), existing);
    close();
  };

  return (
    <Shell title={existing ? 'Edit record' : 'Add record'} onClose={close}>
      {existing && <label>Key<input value={brief(existing.key)} disabled /></label>}
      {needsKey && (
        <>
          <label>Key type
            <select value={keyType} onChange={(e) => setKeyType(e.target.value as KeyType)}>
              <option value="string">String</option>
              <option value="number">Number</option>
              {store?.autoIncrement && <option value="auto">Auto-increment</option>}
            </select>
          </label>
          {keyType !== 'auto' && <label>Key<input autoFocus value={keyText} onChange={(e) => kt.setValue(e.target.value)} onKeyDown={kt.onKeyDown} /></label>}
          {keyError && keyText !== '' && <div className="error-text">{keyError}</div>}
          {keyClash && <div className="error-text">A record with this key exists; saving would overwrite it. Edit that record instead.</div>}
        </>
      )}
      {store?.keyPath && keyId === null && <div className="meta">The key comes from the value's <code>{JSON.stringify(store.keyPath)}</code> field.</div>}
      <label>Value (JSON)<textarea rows={12} value={text} onChange={(e) => tx.setValue(e.target.value)} onKeyDown={tx.onKeyDown} spellCheck={false} /></label>
      <div className="meta">Special values use tagged JSON, e.g. <code>{'{"$type":"Date","v":"2026-01-01T00:00:00.000Z"}'}</code>.</div>
      {jsonError && <div className="error-text">{jsonError}</div>}
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn primary" disabled={invalid} onClick={save}>Save</button>
      </div>
    </Shell>
  );
}

function IdbConfirm({ mode, keyId }: { mode: 'delete' | 'clear'; keyId?: string }) {
  const close = () => useUi.getState().openDialog(null);
  const { sel, records } = useIdb();
  const rec = keyId === undefined ? undefined : records.find((r) => idOf(r.key) === keyId);
  const run = () => {
    if (mode === 'clear') void useIdb.getState().clear();
    else if (rec) void useIdb.getState().remove(rec);
    close();
  };
  return (
    <Shell title={mode === 'clear' ? 'Clear object store?' : 'Delete record?'} onClose={close}>
      {mode === 'clear'
        ? <p>Remove <strong>every record</strong> from <code>{sel?.store}</code>. This cannot be undone.</p>
        : <p>Delete the record with key <code>{rec ? brief(rec.key) : keyId}</code>. You can undo right after.</p>}
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn danger" autoFocus onClick={run}>{mode === 'clear' ? 'Clear' : 'Delete'}</button>
      </div>
    </Shell>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (sec: number) => {
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function CookieModal({ id }: { id: string | null }) {
  const close = () => useUi.getState().openDialog(null);
  const { cookies, url } = useCookies();
  const existing = id === null ? undefined : cookies.find((c) => cookieId(c) === id);
  const host = (() => { try { return new URL(url ?? '').hostname; } catch { return ''; } })();
  const init: CookieDraft = existing
    ? draftOf(existing)
    : { name: '', value: '', domain: '', host, path: '/', secure: (url ?? '').startsWith('https:'), httpOnly: false, sameSite: 'lax', expirationDate: undefined };

  const n = useUndoable(init.name);
  const v = useUndoable(init.value);
  const [domain, setDomain] = useState(init.domain);
  const [path, setPath] = useState(init.path);
  const [secure, setSecure] = useState(init.secure);
  const [httpOnly, setHttpOnly] = useState(init.httpOnly);
  const [sameSite, setSameSite] = useState<SameSite>(init.sameSite);
  const [session, setSession] = useState(init.expirationDate === undefined);
  const [expires, setExpires] = useState(toLocalInput(init.expirationDate ?? Date.now() / 1000 + 86400));

  const expSec = session ? undefined : Math.floor(new Date(expires).getTime() / 1000);
  const problem =
    !n.value ? 'A name is required.'
    : !path.startsWith('/') ? 'Path must start with /.'
    : sameSite === 'no_restriction' && !secure ? 'SameSite=None requires Secure.'
    : expSec !== undefined && Number.isNaN(expSec) ? 'Invalid expiry date.'
    : null;

  const save = () => {
    if (problem) return;
    void useCookies.getState().save(existing ?? null, {
      name: n.value, value: v.value, domain, host: existing ? init.host : host, path, secure, httpOnly, sameSite,
      expirationDate: expSec, storeId: existing?.storeId, partitionKey: existing?.partitionKey,
    });
    close();
  };

  return (
    <Shell title={existing ? 'Edit cookie' : 'Add cookie'} onClose={close}>
      <label>Name<input autoFocus value={n.value} onChange={(e) => n.setValue(e.target.value)} onKeyDown={n.onKeyDown} /></label>
      <label>Value<textarea rows={4} value={v.value} onChange={(e) => v.setValue(e.target.value)} onKeyDown={v.onKeyDown} spellCheck={false} /></label>
      <div className="row2">
        <label>Domain (empty = host-only for {host})<input value={domain} placeholder={host} onChange={(e) => setDomain(e.target.value)} /></label>
        <label>Path<input value={path} onChange={(e) => setPath(e.target.value)} /></label>
      </div>
      <div className="row2">
        <label>SameSite
          <select value={sameSite} onChange={(e) => setSameSite(e.target.value as SameSite)}>
            <option value="unspecified">Unspecified</option>
            <option value="lax">Lax</option>
            <option value="strict">Strict</option>
            <option value="no_restriction">None</option>
          </select>
        </label>
        <label>Expires
          <input type="datetime-local" value={expires} disabled={session} onChange={(e) => setExpires(e.target.value)} />
        </label>
      </div>
      <div className="flags">
        <label className="check"><input type="checkbox" checked={session} onChange={(e) => setSession(e.target.checked)} /> Session</label>
        <label className="check"><input type="checkbox" checked={secure} onChange={(e) => setSecure(e.target.checked)} /> Secure</label>
        <label className="check"><input type="checkbox" checked={httpOnly} onChange={(e) => setHttpOnly(e.target.checked)} /> HttpOnly</label>
      </div>
      {problem && n.value && <div className="error-text">{problem}</div>}
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn primary" disabled={!!problem} onClick={save}>Save</button>
      </div>
    </Shell>
  );
}

function CookieConfirm({ id }: { id: string }) {
  const close = () => useUi.getState().openDialog(null);
  const cookie = useCookies().cookies.find((c) => cookieId(c) === id);
  return (
    <Shell title="Delete cookie?" onClose={close}>
      <p>Delete <code>{cookie?.name ?? id}</code> for {cookie?.domain}. You can undo right after.</p>
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn danger" autoFocus onClick={() => { if (cookie) void useCookies.getState().remove(cookie); close(); }}>Delete</button>
      </div>
    </Shell>
  );
}

function ClearConfirm({ title, onConfirm, children }: { title: string; onConfirm: () => void; children: React.ReactNode }) {
  const close = () => useUi.getState().openDialog(null);
  return (
    <Shell title={title} onClose={close}>
      <p>{children}</p>
      <div className="actions">
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn danger" autoFocus onClick={() => { onConfirm(); close(); }}>Clear all</button>
      </div>
    </Shell>
  );
}

function KvClearConfirm() {
  const area = useUi((s) => s.area);
  const origin = useUi((s) => s.origin);
  const count = useAreaRows()[area].length;
  return (
    <ClearConfirm title={`Clear ${area} storage?`} onConfirm={() => void clearEntries()}>
      Delete <strong>all {count} entries</strong> for <code>{origin}</code>, including any hidden by the filter. You can undo right after.
    </ClearConfirm>
  );
}

function CookieClearConfirm() {
  const count = useCookies((s) => s.cookies.length);
  return (
    <ClearConfirm title="Clear cookies?" onConfirm={() => void useCookies.getState().clear()}>
      Delete <strong>all {count} cookies</strong> this page would send, including any hidden by the filter.
      Cookies shared with other subdomains are deleted too. You can undo right after.
    </ClearConfirm>
  );
}

function ImportConfirm({ plan }: { plan: ImportPlan }) {
  const close = () => useUi.getState().openDialog(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await plan.run(); } finally { close(); }
  };
  return (
    <Shell title={plan.title} onClose={busy ? () => undefined : close}>
      {plan.lines.map((l, i) => <p key={i} style={{ margin: '6px 0' }}>{l}</p>)}
      <div className="meta">Imports cannot be undone.</div>
      <div className="actions">
        <button className="btn" disabled={busy} onClick={close}>Cancel</button>
        <button className="btn primary" autoFocus disabled={busy} onClick={() => void run()}>{busy ? 'Importing' : 'Import'}</button>
      </div>
    </Shell>
  );
}

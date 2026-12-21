import { useEffect, useState } from 'react';
import { deleteEntry, saveEntry } from '../stores/actions';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';
import { prettyValue } from '../lib/classify';
import { brief, idOf, pretty } from '../lib/tagged';
import { useIdb } from '../stores/idb';

export function Dialogs() {
  const dialog = useUi((s) => s.dialog);
  if (!dialog) return null;
  switch (dialog.kind) {
    case 'edit': return <EditModal editKey={dialog.key} />;
    case 'delete': return <ConfirmDelete keyName={dialog.key} />;
    case 'idb-edit': return <IdbEditModal keyId={dialog.key} />;
    case 'idb-delete': return <IdbConfirm mode="delete" keyId={dialog.key} />;
    case 'idb-clear': return <IdbConfirm mode="clear" />;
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
  const [key, setKey] = useState(editKey ?? '');
  const [value, setValue] = useState(existing ? prettyValue(existing.value, existing.type) : '');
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
      <label>Key<input autoFocus value={key} onChange={(e) => setKey(e.target.value)} /></label>
      {clash && <div className="error-text">An entry with this key already exists.</div>}
      <label>Value<textarea rows={10} value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} /></label>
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
  const [keyText, setKeyText] = useState('');
  const [text, setText] = useState(existing ? pretty(existing.value) : '{\n  \n}');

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
          {keyType !== 'auto' && <label>Key<input autoFocus value={keyText} onChange={(e) => setKeyText(e.target.value)} /></label>}
          {keyError && keyText !== '' && <div className="error-text">{keyError}</div>}
          {keyClash && <div className="error-text">A record with this key exists; saving would overwrite it. Edit that record instead.</div>}
        </>
      )}
      {store?.keyPath && keyId === null && <div className="meta">The key comes from the value's <code>{JSON.stringify(store.keyPath)}</code> field.</div>}
      <label>Value (JSON)<textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></label>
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

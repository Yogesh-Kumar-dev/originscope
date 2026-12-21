import { useEffect, useState } from 'react';
import { deleteEntry, saveEntry } from '../stores/actions';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';
import { prettyValue } from '../lib/classify';

export function Dialogs() {
  const dialog = useUi((s) => s.dialog);
  if (!dialog) return null;
  return dialog.kind === 'edit' ? <EditModal editKey={dialog.key} /> : <ConfirmDelete keyName={dialog.key} />;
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

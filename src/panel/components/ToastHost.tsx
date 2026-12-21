import { useEffect } from 'react';
import { useUi } from '../stores/ui';

export function ToastHost() {
  const toast = useUi((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useUi.getState().showToast(null), toast.error ? 8000 : 6000);
    return () => clearTimeout(t);
  }, [toast?.id]);
  if (!toast) return null;
  return (
    <div className={`toast${toast.error ? ' bad' : ''}`} role="status">
      <span>{toast.message}</span>
      {toast.undo && (
        <button className="link" onClick={() => { void toast.undo!(); useUi.getState().showToast(null); }}>Undo</button>
      )}
      <button className="link" aria-label="Dismiss" onClick={() => useUi.getState().showToast(null)}>✕</button>
    </div>
  );
}

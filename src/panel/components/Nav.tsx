import { useClipboard } from '../stores/clipboard';
import { useLive } from '../stores/live';
import { useUi, type View } from '../stores/ui';
import type { Area } from '../../shared/types';

type Item = { label: string; title: string; view: View; area?: Area; icon: string };

const ITEMS: Item[] = [
  { label: 'Site', title: 'Site info', view: 'site', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7h.01' },
  { label: 'Local', title: 'Local Storage', view: 'kv', area: 'local', icon: 'M4 6h16v12H4zM4 10h16' },
  { label: 'Session', title: 'Session Storage', view: 'kv', area: 'session', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2' },
  { label: 'Cookies', title: 'Cookies', view: 'cookies', icon: 'M12 3a9 9 0 1 0 9 9c-3 1-5-1-4-3-3 1-6-2-5-6zM9 10h.01M10 15h.01M15 14h.01' },
  { label: 'IDB', title: 'IndexedDB', view: 'idb', icon: 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0' },
  { label: 'Clip', title: 'Clipboard history', view: 'clipboard', icon: 'M8 4h8v4H8zM8 6H6v15h12V6h-2' },
];

export function Nav() {
  const view = useUi((s) => s.view);
  const area = useUi((s) => s.area);
  const recording = useClipboard((s) => s.on);
  const live = useLive((s) => s.on);
  return (
    <nav className="nav">
      {ITEMS.map((i) => (
        <button key={i.label} title={i.title} aria-current={view === i.view && (!i.area || area === i.area)}
          onClick={() => (i.area ? useUi.getState().setArea(i.area) : useUi.getState().setView(i.view))}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={i.icon} /></svg>
          <span>{i.label}{i.view === 'clipboard' && recording && <span className="rec" title="Recording"> ●</span>}</span>
        </button>
      ))}
      <label className="live" title="Live updates: watches the page for storage writes. It wraps the page's own Storage and IndexedDB write methods while on.">
        <input type="checkbox" checked={live} onChange={() => void useLive.getState().toggle()} />
        <span>Live</span>
      </label>
    </nav>
  );
}

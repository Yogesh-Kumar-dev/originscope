import { useClipboard } from '../stores/clipboard';
import { useLive } from '../stores/live';
import { useUi, type View } from '../stores/ui';
import { Icon, type IconName } from './Icon';
import type { Area } from '../../shared/types';

type Item = { label: string; title: string; view: View; area?: Area; icon: IconName };

const ITEMS: Item[] = [
  { label: 'Site', title: 'Site info', view: 'site', icon: 'site' },
  { label: 'Local', title: 'Local Storage', view: 'kv', area: 'local', icon: 'local' },
  { label: 'Session', title: 'Session Storage', view: 'kv', area: 'session', icon: 'session' },
  { label: 'Cookies', title: 'Cookies', view: 'cookies', icon: 'cookies' },
  { label: 'IDB', title: 'IndexedDB', view: 'idb', icon: 'idb' },
  { label: 'Clip', title: 'Clipboard history', view: 'clipboard', icon: 'clipboard' },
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
          <Icon name={i.icon} />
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

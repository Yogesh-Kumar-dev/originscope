import type { Area } from '../../shared/types';
import { useAreaRows } from '../stores/selectors';
import { useUi } from '../stores/ui';

const ITEMS: { area: Area; label: string }[] = [
  { area: 'local', label: 'Local Storage' },
  { area: 'session', label: 'Session Storage' },
];

export function Nav() {
  const area = useUi((s) => s.area);
  const setArea = useUi((s) => s.setArea);
  const rows = useAreaRows();
  return (
    <nav className="nav">
      <h4>Web storage</h4>
      {ITEMS.map((i) => (
        <button key={i.area} aria-current={area === i.area} onClick={() => setArea(i.area)}>
          <span>{i.label}</span>
          <span className="count">{rows[i.area].length}</span>
        </button>
      ))}
    </nav>
  );
}

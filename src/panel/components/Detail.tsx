import type { ReactNode } from 'react';
import { copyBack } from '../stores/clipboard';

/** The open row's value and actions, shown under the row itself. */
export function Detail({ cols, meta, text, copy = text, children }: { cols: number; meta: ReactNode; text: string; copy?: string; children: ReactNode }) {
  return (
    <tr className="expand">
      <td colSpan={cols}>
        <div className="meta">{meta}</div>
        <div className="expand-body">
          <pre>{text}</pre>
          <div className="expand-actions">
            <button className="btn" onClick={() => void copyBack(copy)}>Copy</button>
            {children}
          </div>
        </div>
      </td>
    </tr>
  );
}

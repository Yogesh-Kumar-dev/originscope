import { copyBack, useClipboard } from '../stores/clipboard';

const when = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function ClipboardView() {
  const { on, paused, items, selectedId } = useClipboard();
  const sel = items.find((i) => i.id === selectedId);

  if (!on) {
    return (
      <div className="idb">
        <div className="toolbar"><strong>Clipboard history</strong></div>
        <div className="body" style={{ gridTemplateColumns: '1fr' }}>
          <div className="optin">
            <h3>Record what this page copies</h3>
            <p>While this panel is open, OriginScope notes text that you copy or cut on the inspected page and keeps the last 50 entries here.</p>
            <ul>
              <li>It stays in memory. Nothing is saved to disk or sent anywhere, and it disappears when you turn this off or close DevTools.</li>
              <li>Text copied in other apps is never read. This needs no clipboard permission.</li>
              <li>Password fields are skipped. Other sensitive text you copy on the page will be recorded, so turn it off when you are done.</li>
            </ul>
            <button className="btn primary" onClick={() => void useClipboard.getState().enable()}>Start recording</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="idb">
      <div className="toolbar">
        <strong>Clipboard history</strong>
        <span className="meta" style={{ margin: 0 }}>{paused ? 'Paused' : 'Recording'} · {items.length} of 50</span>
        <span className="spacer" />
        <button className="btn" onClick={() => useClipboard.getState().setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        <button className="btn danger" disabled={items.length === 0} onClick={() => useClipboard.getState().clear()}>Clear all</button>
        <button className="btn" onClick={() => void useClipboard.getState().disable()}>Stop and forget</button>
      </div>
      <div className="body">
        <div className="tablewrap">
          {items.length === 0 ? <div className="empty">{paused ? 'Paused.' : 'Copy or cut some text on the page and it will appear here.'}</div> : (
            <table className="clip-table">
              <thead><tr><th>Time</th><th>Text</th><th>Via</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} aria-selected={i.id === selectedId} onClick={() => useClipboard.getState().select(i.id)}>
                    <td>{when(i.time)}</td>
                    <td>{oneLine(i.text)}</td>
                    <td>{i.source === 'api' ? 'button' : i.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <aside className="detail">
          {!sel ? <div className="empty">Select an entry to see the full text.</div> : (
            <>
              <h3>{when(sel.time)}</h3>
              <div className="actions left">
                <button className="btn" onClick={() => void copyBack(sel.text)}>Copy again</button>
                <button className="btn danger" onClick={() => useClipboard.getState().remove(sel.id)}>Remove</button>
              </div>
              <div className="meta">{sel.text.length} characters{sel.truncated ? ' (cut off at 20,000)' : ''} · {sel.href}</div>
              <pre>{sel.text}</pre>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

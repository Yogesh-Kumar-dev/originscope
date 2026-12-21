import { useState } from 'react';
import {
  bumpCounterInTopFrame,
  evalInPage,
  grantedPermissions,
  inspectedTabId,
  readAllFrames,
} from '../../src/panel/api';

type Test = { name: string; run: () => Promise<unknown> };

const tests: Test[] = [
  {
    name: 'A. Read storage with chrome.scripting (all frames)',
    run: () => readAllFrames(),
  },
  {
    name: 'C. Read localStorage with devtools.inspectedWindow.eval',
    run: () =>
      evalInPage('JSON.stringify({origin: location.origin, local: Object.entries(localStorage)})'),
  },
  {
    name: 'D. Isolated-world counter (rises on each press until the page reloads)',
    run: () => bumpCounterInTopFrame(),
  },
  {
    name: 'F. Permissions this build actually has',
    run: () => grantedPermissions(),
  },
];

export function App() {
  const [out, setOut] = useState<Record<string, string>>({});

  async function run(t: Test) {
    setOut((o) => ({ ...o, [t.name]: 'running...' }));
    let text: string;
    try {
      text = JSON.stringify(await t.run(), null, 2);
    } catch (e) {
      text = 'threw: ' + String(e);
    }
    setOut((o) => ({ ...o, [t.name]: text }));
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 16, colorScheme: 'light dark' }}>
      <h1 style={{ fontSize: 16, margin: 0 }}>OriginScope spike</h1>
      <p>Panel is running. Inspected tab id: {inspectedTabId}</p>
      {tests.map((t) => (
        <section key={t.name} style={{ marginBottom: 16 }}>
          <button onClick={() => run(t)}>{t.name}</button>
          {out[t.name] && (
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, margin: '8px 0 0' }}>
              {out[t.name]}
            </pre>
          )}
        </section>
      ))}
    </main>
  );
}

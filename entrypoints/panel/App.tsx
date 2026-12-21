import { useState } from 'react';
import type { Req, Res } from '../../src/shared/protocol';

const tabId = chrome.devtools.inspectedWindow.tabId;

function send(req: Req): Promise<Res<unknown>> {
  return chrome.runtime.sendMessage(req);
}

function evalInPage(expr: string): Promise<unknown> {
  return new Promise((resolve) => {
    chrome.devtools.inspectedWindow.eval(expr, (result, exception) =>
      resolve(exception ? { exception } : result),
    );
  });
}

type Test = { name: string; run: () => Promise<unknown> };

const tests: Test[] = [
  {
    name: 'A. Read storage through the service worker (executeScript, all frames)',
    run: () => send({ t: 'spike.read', tabId }),
  },
  {
    name: 'B. Call chrome.scripting directly from the panel',
    run: async () => {
      try {
        const r = await chrome.scripting.executeScript({
          target: { tabId },
          func: () => location.origin,
        });
        return { worked: true, result: r[0]?.result };
      } catch (e) {
        return { worked: false, error: String(e) };
      }
    },
  },
  {
    name: 'C. Read localStorage with devtools.inspectedWindow.eval',
    run: () =>
      evalInPage('JSON.stringify({origin: location.origin, local: Object.entries(localStorage)})'),
  },
  {
    name: 'D. Isolated-world counter (press twice: 1 then 2 means it persists)',
    run: () => send({ t: 'spike.counter', tabId }),
  },
  {
    name: 'E. Which chrome.* namespaces exist in the panel',
    run: async () => {
      const c = chrome as unknown as Record<string, unknown>;
      return Object.fromEntries(
        ['devtools', 'runtime', 'scripting', 'tabs', 'cookies', 'storage', 'webNavigation'].map(
          (n) => [n, typeof c[n]],
        ),
      );
    },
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
      <p>Panel is running. Inspected tab id: {tabId}</p>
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

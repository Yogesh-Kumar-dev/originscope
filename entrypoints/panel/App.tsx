export function App() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 16 }}>
      <h1 style={{ fontSize: 16, margin: 0 }}>OriginScope</h1>
      <p>Panel is running. Inspected tab id: {chrome.devtools.inspectedWindow.tabId}</p>
    </main>
  );
}

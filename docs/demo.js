// The landing page's mini panel and cabinet. The data is made up and nothing is stored.
// Icons and type colours are copied from src/panel/components/Icon.tsx and Tag.tsx.
const $ = (id) => document.getElementById(id);
const pretty = (v) => JSON.stringify(v, null, 2);
const b64url = (v) => btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const TONES = {
  string: 'green', number: 'orange', boolean: 'purple', array: 'cyan', JSON: 'blue', object: 'blue', JWT: 'pink',
  HttpOnly: 'green', Secure: 'blue', Lax: 'purple', Strict: 'purple',
};

// A row is { key, value, detail, cells }. A cell is text, or an array of tags.
const kv = (key, type, value, detail = value) =>
  ({ key, value, detail, cells: [[type], `${new TextEncoder().encode(value).length} B`] });
const json = (key, type, v) => kv(key, type, JSON.stringify(v), pretty(v));
const cookie = (key, value, expires, flags) => ({ key, value, detail: value, cells: ['shop.example', expires, flags] });
const order = (id, status, day, items) => {
  const v = { id, status, placed: { $type: 'Date', v: `2026-11-${day}T10:12:00.000Z` }, items: { $type: 'Map', v: items } };
  return { key: String(id), value: JSON.stringify(v), detail: pretty(v), cells: [['object']] };
};

const jwtHeader = { alg: 'HS256', typ: 'JWT' };
const jwtPayload = { sub: '42', name: 'Sam', exp: 1893456000 };
const jwt = `${b64url(jwtHeader)}.${b64url(jwtPayload)}.c2FtcGxl`;
const jwtText = `Header\n${pretty(jwtHeader)}\n\nPayload\n${pretty(jwtPayload)}\n\nExpires: 2030-01-01T00:00:00.000Z\nSignature not verified.`;

const KV = ['Key', 'Value', 'Type', 'Size'];
const TABS = [
  { label: 'Local', title: 'Local Storage', cols: KV, icon: 'M4 6h16v12H4zM4 10h16', open: 'auth.token', rows: [
    kv('auth.token', 'JWT', jwt, jwtText),
    json('cart', 'array', [{ sku: 'MUG-01', qty: 2 }, { sku: 'TEE-07', qty: 1 }]),
    kv('feature.betaCheckout', 'boolean', 'true'),
    kv('lastSeen', 'string', '2026-12-21T09:14:00Z'),
    kv('theme', 'string', 'dark'),
    json('user.prefs', 'JSON', { currency: 'EUR', newsletter: false, layout: { density: 'compact', sidebar: true } }),
    kv('visits', 'number', '42'),
  ] },
  { label: 'Session', title: 'Session Storage', cols: KV, icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', rows: [
    json('checkout.draft', 'JSON', { step: 'shipping', country: 'DE', giftWrap: false }),
    kv('scrollY', 'number', '1280'),
  ] },
  { label: 'Cookies', title: 'Cookies', cols: ['Name', 'Value', 'Domain', 'Expires', 'Flags'], icon: 'M12 3a9 9 0 1 0 9 9c-3 1-5-1-4-3-3 1-6-2-5-6zM9 10h.01M10 15h.01M15 14h.01', open: 'session_id', rows: [
    cookie('session_id', 'abc123', 'Session', ['HttpOnly', 'Secure', 'Lax']),
    cookie('csrf', '9f2c41d0', 'Session', ['Secure', 'Strict']),
    cookie('prefs', 'dark=1', '2027-06-01 00:00', ['Lax']),
  ] },
  { label: 'IDB', title: 'shop / orders', cols: ['Key', 'Value', 'Type'], icon: 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0', open: '1001', rows: [
    order(1001, 'shipped', 28, [['MUG-01', 2], ['TEE-07', 1]]),
    order(1002, 'paid', 29, [['CAP-03', 1]]),
    order(1003, 'refunded', 30, [['TEE-07', 4]]),
  ] },
];

let tab = TABS[0];
let undo = null;

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function toggle(row) {
  tab.open = tab.open === row.key ? null : row.key;
  render();
  focusRow(row.key);
}

const focusRow = (key) => [...$('table').querySelectorAll('.row button')].find((b) => b.dataset.key === key)?.focus({ preventScroll: true });

function remove(row) {
  const from = tab;
  const index = from.rows.indexOf(row);
  from.rows.splice(index, 1);
  undo = () => {
    from.rows.splice(index, 0, row);
    tab = from;
    $('filter').value = '';
    render();
    focusRow(row.key);
  };
  render();
  $('toast-text').textContent = `Deleted ${row.key}`;
  $('undo').hidden = false;
  $('undo').focus({ preventScroll: true });
}

function render() {
  for (const [i, b] of [...$('rail').children].entries()) b.setAttribute('aria-pressed', TABS[i] === tab);
  $('count').textContent = `${tab.title} · ${tab.rows.length}`;

  const q = $('filter').value.trim().toLowerCase();
  const rows = tab.rows.filter((r) => `${r.key}\n${r.value}`.toLowerCase().includes(q));
  const body = el('tbody');
  for (const row of rows) {
    const open = row.key === tab.open;
    const button = el('button', { type: 'button', textContent: row.key });
    button.dataset.key = row.key;
    button.setAttribute('aria-expanded', open);
    const cells = row.cells.map((c) => el('td', {}, ...(Array.isArray(c) ? c.map((t) => el('span', { className: `tag ${TONES[t]}`, textContent: t })) : [c])));
    // The click bubbles up from the button, so mouse and keyboard share one handler.
    body.append(el('tr', { className: open ? 'row open' : 'row', onclick: () => toggle(row) }, el('td', {}, button), el('td', {}, row.value), ...cells));
    if (open) {
      const del = el('button', { type: 'button', textContent: 'Delete', onclick: () => remove(row) });
      del.setAttribute('aria-label', `Delete ${row.key}`);
      body.append(el('tr', { className: 'detail' }, el('td', { colSpan: tab.cols.length }, el('div', {}, el('pre', { textContent: row.detail }), del))));
    }
  }
  if (!rows.length) body.append(el('tr', {}, el('td', { className: 'empty', colSpan: tab.cols.length, textContent: q ? 'No rows match the filter.' : 'Nothing stored here.' })));

  $('table').className = tab.label.toLowerCase();
  $('table').replaceChildren(el('thead', {}, el('tr', {}, ...tab.cols.map((c) => el('th', { scope: 'col', textContent: c })))), body);
}

for (const t of TABS) {
  const button = el('button', { type: 'button', title: t.title, onclick: () => { tab = t; $('filter').value = ''; render(); } });
  // Constant markup from this file, no outside data.
  button.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${t.icon}"/></svg>${t.label}`;
  $('rail').append(button);
}
$('filter').oninput = render;
$('undo').onclick = () => {
  $('undo').hidden = true;
  $('toast-text').textContent = '';
  undo();
};
render();
$('panel').hidden = false;

// The hero's cabinet: one drawer open at a time.
const drawers = [...$('cabinet').querySelectorAll('button')];
for (const button of drawers) {
  button.onclick = () => {
    const opening = button.getAttribute('aria-expanded') === 'false';
    for (const b of drawers) {
      const open = opening && b === button;
      b.setAttribute('aria-expanded', open);
      $(b.getAttribute('aria-controls')).hidden = !open;
    }
  };
}

// The download starts on its own; show what to do with it.
$('download').addEventListener('click', () => $('install').scrollIntoView());

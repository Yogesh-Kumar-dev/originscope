# OriginScope

**[Website and live demo](https://yogesh-kumar-dev.github.io/originscope/)**

A Chrome DevTools panel to view, edit, import and export a site's **localStorage**,
**sessionStorage**, **IndexedDB** and **cookies**, with an opt-in **clipboard history**.
Open DevTools on any page and pick the **OriginScope** tab, or click the toolbar icon to open it in its own window or tab.

It started as a learning project about how Chrome extensions are built, and it is meant to be
read as much as used: the code is small, typed and commented where the browser forces odd choices.

![Web storage](docs/screenshots/web-storage.png)

*Screenshots use sample data, rendered with a stand-in for the extension APIs.*

## Features

The views are tabs on a left rail. In each table, click a row to open its value and actions under it.

- **Toolbar popup**: click the icon to see how much the page stores, then open a section in a separate window
  or a browser tab. It is the same app as the DevTools panel, tied to the tab you opened it from.
- **Site info**: the tab the panel opens on. Page facts, storage quota, what is stored, service workers and caches.
- **Web storage**: browse localStorage and sessionStorage per origin, including iframes. Sort, filter,
  see the detected type (string, JSON, array, number, boolean, JWT) and size, add, edit, rename, delete.
  Edits happen in a modal with JSON validation; deletes ask first and offer undo.
  JWTs are shown decoded, with their expiry (the signature is not verified). **Clear all** empties an area.
- **IndexedDB**: databases, object stores, key paths and indexes. Records are paged and shown as
  *tagged JSON* so values JSON cannot express stay visible and editable: `Date`, `Map`, `Set`, `RegExp`,
  `BigInt`, `NaN`, `-0`, typed arrays, `Blob`/`File` (up to 1 MB), and cyclic or shared objects.
  Add with a String, Number or Auto-increment key, edit, delete with undo, clear a store.
- **Cookies**: every cookie the page would send, `HttpOnly` ones included. Edit value, domain, path,
  expiry, `Secure`, `HttpOnly` and `SameSite`. The table updates when cookies change.
  **Clear all** deletes every cookie listed, with undo.
- **Live updates** (opt-in): the tables follow the page as it writes to storage.
- **Clipboard history** (opt-in): the last 50 things the page copied or cut, kept in memory only.
- **Import and export** as JSON for each view, with a preview of what will change before anything is written.
- Follows the DevTools light or dark theme, or the system's outside DevTools. Undo and redo (Ctrl or Cmd+Z) work inside the edit fields.

| IndexedDB | Cookies |
| --- | --- |
| ![IndexedDB](docs/screenshots/indexeddb.png) | ![Cookies](docs/screenshots/cookies.png) |
| **Edit modal** | **Clipboard history** |
| ![Edit modal](docs/screenshots/edit-modal.png) | ![Clipboard history](docs/screenshots/clipboard.png) |
| **Site info** | **Light theme** |
| ![Site info](docs/screenshots/site-info.png) | ![Light theme](docs/screenshots/light-theme.png) |

## Install

Download [originscope-chrome.zip](https://github.com/Yogesh-Kumar-dev/originscope/releases/latest/download/originscope-chrome.zip),
extract it to a folder you will keep, then follow the steps below and select that folder.

To build it yourself instead, you need Node.js 22 or newer and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the extracted folder, or `.output/chrome-mv3` if you built it.
3. Open DevTools (F12) on any page and pick the **OriginScope** tab, or click the toolbar icon.

Needs Chrome 116 or newer.

It is not on the Chrome Web Store. For development, `pnpm dev` rebuilds on every change; load
`.output/chrome-mv3-dev` once and reload the panel after edits.

## Permissions and privacy

| Permission | Why |
| --- | --- |
| `scripting` + access to all sites | Reading and writing a page's storage means running a small function inside that page. Chrome refuses that without host access, so the manifest asks for all sites. Chrome shows this as "read and change all your data on all websites". |
| `cookies` | `chrome.cookies` is how httpOnly cookies are read and edited. |
| `devtools_page` | To add the panel. |

Nothing leaves your device: there are no network calls, no analytics and no remote code. The extension
only runs code in a page while its panel, window or tab is open, and once when you click the toolbar icon, to count entries. (Live updates and clipboard history leave small
wrappers in the page until it reloads; with OriginScope closed they do nothing.)

- **Exports can contain tokens and personal data.** Treat the files like passwords.
- **Live updates** work by wrapping the page's own `Storage` and IndexedDB write methods. The originals
  always run unchanged. It is off by default.
- **Clipboard history** records text the *page* copies or cuts. It never reads your system clipboard, skips
  password fields, and is forgotten when you stop it or close OriginScope. It is off by default.
- Anything a page tells the panel (change hints, clipboard text) is treated as untrusted: the panel checks
  who sent it, re-reads data through its own calls, and shows text as plain text.

## Known limits

- Live updates miss direct property assignment (`localStorage.foo = 'x'`) and iframes created after it was turned on.
- IndexedDB records holding a `Blob` over 1 MB are read-only here; they are left out of exports.
- Paging uses an offset, so very deep pages of very large stores are slow.
- With the DevTools panel and the full view open on the same page, use Live updates and clipboard history in one of them: the page reports to the last one that turned them on.
- Chrome only. Firefox is not supported.

## How it works

The panel is an ordinary React page. To reach a page's storage it calls `chrome.scripting.executeScript`
with a function that runs inside the page, so those functions (`src/panel/page-*.ts`) are written to be
self-contained: no imports, no outside variables, because Chrome sends them as text.
Cookies come from `chrome.cookies` directly. There is no background service worker.

```
entrypoints/devtools   registers the panel
entrypoints/panel      the React app, in DevTools or its own window or tab
entrypoints/popup      the toolbar popup
assets/icon.svg        source of the PNGs in public/icon
src/panel/api.ts       storage, cookie and messaging calls to chrome.*
src/panel/lib/host.ts  where the panel runs: inspected tab, theme, navigation
src/panel/page-*.ts    functions injected into the inspected page
src/panel/stores/      Zustand state and actions
src/panel/components/  views and dialogs
tests/                 Vitest
docs/                  the website (GitHub Pages serves this folder) and screenshots
```

Built with [WXT](https://wxt.dev), React, TypeScript, Zustand and TanStack Table.

## Development

```bash
pnpm dev        # rebuilds on change
pnpm test       # unit tests (value classifier, file formats, IndexedDB and the serializer)
pnpm compile    # type check
pnpm zip        # .output/originscope-<version>-chrome.zip
```

## License

MIT, see [LICENSE](LICENSE).

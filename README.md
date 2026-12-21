# OriginScope

A Chrome DevTools panel to view, edit, import and export a site's localStorage,
sessionStorage, IndexedDB and cookies, plus an opt-in clipboard history.

> Status: early scaffold. The panel loads; storage features are being built.

## Install (from source)

Requires Node.js 22 or newer and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select `.output/chrome-mv3`.
3. Open DevTools on any page and pick the **OriginScope** tab.

## Permissions

OriginScope asks for access to all sites because a storage inspector has to
read whichever site you are inspecting. Chrome shows this as "read and change
all your data on all websites". Nothing leaves your device: no network calls,
no analytics, no remote code.

## Privacy

Exports can contain tokens and personal data. Treat exported files like
passwords.

## License

MIT, see [LICENSE](LICENSE).

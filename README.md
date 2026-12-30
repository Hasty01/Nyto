# NYTO — Your mind. Your notes. Your day.

NYTO is an offline-first personal productivity web application built for mobile-first use and ready to package into an Android APK via a website-to-APK wrapper or Android WebView.

## Features

- **Home Dashboard**: Time-based greeting, current date, task progress ring, daily focus priorities, pinned notes, recently edited notes, and quick create actions.
- **Today Focus**: Pick up to 3–10 important tasks for the day, view scheduled and overdue items, capture quick notes, and switch into distraction-free Focus Mode.
- **Notes Manager**: Folders, tags, checklists, instant search, sorting (modified, created, title), pin/unpin, linked tasks shown inside notes, full-screen mobile editor, and debounced auto-save to IndexedDB with live save status.
- **Task Manager**: Today, Upcoming, Overdue, Completed, and All views, task lists, priorities (Low, Medium, High), due dates, inline editing, linked notes, and optional foreground reminders plus downloadable `.ics` calendar alarm export for reliable device notifications.
- **Local-First Storage**: All data lives in IndexedDB (`nyto_local_db`) on your device. Zero backend, zero accounts, zero trackers, zero ads, and zero runtime external network dependencies.
- **JSON Backup & Restore**: Download full JSON backups, validate imports against the NYTO schema, reject corrupted/incompatible files, deduplicate records, and restore using **Merge** or **Replace** (with overwrite confirmation and import summary).
- **Subtle Binary Background**: Battery-friendly canvas animation of falling `0`s and `1`s that pauses when backgrounded, respects `prefers-reduced-motion`, and exposes toggle and intensity controls in Settings.
- **PWA & APK Ready**: Includes relative asset paths (`base: './'`), hash navigation, `public/manifest.json`, offline Service Worker (`public/sw.js`), standard PNG icons (`72px`–`512px`, Apple touch icon, and maskable safe-zone icons), and a zero-blank-screen launch loader.

## Local Development & Build

```bash
npm install
npm run dev
```

To build the production bundle for web hosting or Android APK packaging:

```bash
npm run build
```

The output in `dist/` is fully self-contained and ready for static hosting or local bundling inside an Android WebView (`WebViewAssetLoader` or `file:///android_asset/`).

## Packaging as an Android APK

1. Run `npm run build`.
2. Copy the contents of `dist/` into your Android project's `assets/` folder or upload the `dist/` ZIP to a website-to-APK builder.
3. Recommended WebView settings:
   - Enable JavaScript (`setJavaScriptEnabled(true)`)
   - Enable DOM storage (`setDomStorageEnabled(true)`) — required for IndexedDB and theme caching
   - Serve via `WebViewAssetLoader` on `https://appassets.androidplatform.net/` so Service Workers and IndexedDB work identically to Chrome.
   - Intercept external URLs in `shouldOverrideUrlLoading` to stay offline.
   - Set status bar / navigation bar color to `#080D18` in dark mode or `#F4F7FB` in light mode.

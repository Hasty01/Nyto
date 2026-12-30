# NYTO — Your mind. Your notes. Your day.

NYTO is an offline-first personal productivity application built with React, TypeScript, Vite, Tailwind CSS, IndexedDB, and Capacitor Android (`com.hastyjoel.nyto`).

## Features

- **Home Dashboard**: Time-based greeting, current date, task progress ring, daily focus priorities, pinned notes, recently edited notes, and quick create actions.
- **Today Focus**: Pick up to 3–10 important tasks for the day, view scheduled and overdue items, capture quick notes, and switch into distraction-free Focus Mode.
- **Notes Manager**: Folders, tags, checklists, instant search, sorting (modified, created, title), pin/unpin, linked tasks shown inside notes, full-screen mobile editor, and debounced auto-save to IndexedDB with live save status.
- **Task Manager**: Today, Upcoming, Overdue, Completed, and All views, task lists, priorities (Low, Medium, High), due dates, inline editing, linked notes, and optional foreground reminders plus downloadable/shareable `.ics` calendar alarm export for reliable device alarms.
- **Local-First Storage**: All data lives in IndexedDB (`nyto_local_db`) on your device. Zero backend, zero accounts, zero trackers, zero ads, zero runtime external network dependencies, and no `INTERNET` permission in the Android manifest.
- **JSON Backup & Restore**: Export all data to JSON (native Android Share sheet via `@capacitor/filesystem` + `@capacitor/share`, or direct browser download on web), validate imports, reject corrupted/incompatible files, deduplicate records, and restore using **Merge** or **Replace** mode with overwrite confirmation and import summary.
- **Subtle Binary Background**: Battery-friendly canvas animation of falling `0`s and `1`s that pauses when backgrounded, respects `prefers-reduced-motion`, and exposes toggle and intensity controls in Settings.

## Capacitor Android Integration

- **App Name**: `NYTO`
- **Package / App ID**: `com.hastyjoel.nyto`
- **Web Directory**: `dist` (relative `./` base path, served locally via Capacitor's `https://localhost` scheme with zero remote server URL)
- **Official Plugins**:
  - `@capacitor/app` — hardware back-button handling (closes Focus Mode, closes Note Editor, returns to Home, then exits)
  - `@capacitor/status-bar` — status bar icon & background syncing with NYTO Dark/Light/System themes
  - `@capacitor/splash-screen` — hides native splash smoothly once IndexedDB loads
  - `@capacitor/keyboard` — native `adjustResize` keyboard behavior for mobile note/task editing
  - `@capacitor/filesystem` & `@capacitor/share` — permission-free JSON backup and `.ics` reminder export via Android `FileProvider` and native Share sheet
- **Android Manifest**: Zero unnecessary permissions (`INTERNET` removed, `usesCleartextTraffic="false"`), `adjustResize` keyboard mode, and `allowBackup="true"`.
- **Branding**: Launcher icons (legacy, round, adaptive foreground with `#111217` background) and portrait/landscape splash screens generated from your supplied official NYTO assets.
- **Service Worker**: Active for the web PWA build; automatically skipped inside native Capacitor Android so APK upgrades always load fresh bundled local assets.

## Development & Build Commands

```bash
npm install
npm run dev          # Local web development server
npm run build        # Production web bundle in dist/
npm run lint         # TypeScript check (tsc --noEmit)
npx cap sync android # Copy dist/ & sync native plugins into android/
npx cap open android # Open android/ in Android Studio
```

Or build and sync in one step:

```bash
npm run android:sync
```

## Building the Android APK

An APK cannot be compiled in environments without Java/JDK and the Android SDK. To build your APK locally:

1. Install **Android Studio** (with Android SDK Platform 36 and JDK 21) — Capacitor 8 uses Gradle `8.14.3` and Android Gradle Plugin `8.13.0` (`minSdk 24`, `targetSdk 36`).
2. Run:
   ```bash
   npm install
   npm run build
   npx cap sync android
   npx cap open android
   ```
3. In Android Studio, wait for Gradle sync, then choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or run `./gradlew assembleDebug` inside `android/`).

## Current Platform Notes / Limitations

- **Background alarms**: Because NYTO has zero backend and avoids `SCHEDULE_EXACT_ALARM` / `POST_NOTIFICATIONS` permissions, reminders trigger while the app is open, and every scheduled task offers one-tap `.ics` calendar export for native Android alarms.
- **Optional cloud backup**: Google Drive backup is intentionally excluded so the app remains strictly offline with zero network permissions. Re-add `android.permission.INTERNET` to `android/app/src/main/AndroidManifest.xml` if you add cloud sync in the future.
- **APK binary**: Verified through `npm run build` and `npx cap sync android`; no APK binary was compiled in this environment because Java and Android SDK are not installed here.

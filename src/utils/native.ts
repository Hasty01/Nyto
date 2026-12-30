import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Keyboard } from '@capacitor/keyboard';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Syncs Android system status bar appearance with NYTO's active Light/Dark theme.
 */
export async function syncNativeSystemBars(theme: 'dark' | 'light'): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#080D18' : '#F4F7FB',
    });
    // Style.Dark = light icons (for dark background), Style.Light = dark icons (for light background)
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
  } catch {
    // Ignore on platforms/WebViews where StatusBar plugin is unavailable
  }
}

/**
 * Hides the native Android splash screen once the local IndexedDB workspace is ready.
 */
export async function hideNativeSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 200 });
  } catch {
    // Ignore if already hidden
  }
}

/**
 * Configures native keyboard behavior and listens for Android hardware back button presses.
 * Returns a cleanup function.
 */
export function registerNativeBackHandler(onBack: () => boolean): () => void {
  if (!isNativeAndroid()) return () => {};

  let handlePromise: ReturnType<typeof CapApp.addListener> | null = null;
  let removed = false;

  handlePromise = CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (handled) return;
    if (canGoBack) {
      window.history.back();
    } else {
      void CapApp.exitApp();
    }
  });

  // Ensure keyboard accessory bar / scroll behavior stays smooth
  void Keyboard.setScroll({ isDisabled: false }).catch(() => undefined);

  return () => {
    removed = true;
    if (handlePromise) {
      void handlePromise.then((h) => {
        if (removed) void h.remove();
      });
    }
  };
}

/**
 * Exports a UTF-8 text file (JSON backup or .ics calendar reminder).
 * On Android via Capacitor, writes to Cache directory and opens the native Share sheet
 * so users can save directly to Files/Downloads or share without needing storage permissions.
 * On web browsers, falls back to standard Blob anchor download.
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string,
  shareTitle: string
): Promise<'shared' | 'downloaded'> {
  if (isNativeAndroid()) {
    const result = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: shareTitle,
      url: result.uri,
      dialogTitle: shareTitle,
    });
    return 'shared';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

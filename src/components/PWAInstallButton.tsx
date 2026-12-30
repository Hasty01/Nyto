import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../utils/pwa';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <p className="text-xs text-[var(--nyto-text-muted)]">
        Running as an installed standalone app.
      </p>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#168BFF] hover:bg-[#0f7ae8] text-white ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install NYTO</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer nyto-surface text-[var(--nyto-text)] hover:border-[var(--nyto-accent)] ${
            compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Install app</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install NYTO on iPhone or iPad"
          >
            <div className="w-full max-w-sm rounded-2xl nyto-surface p-6 space-y-4">
              <h3 className="text-base font-semibold text-[var(--nyto-text)]">
                Add NYTO to Home Screen
              </h3>
              <ol className="space-y-2 text-sm text-[var(--nyto-text-secondary)] list-decimal list-inside">
                <li>Tap the Share button in your browser toolbar.</li>
                <li>Choose Add to Home Screen.</li>
                <li>Open NYTO from your home screen for full offline use.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#168BFF] text-white text-sm font-medium cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (compact) return null;

  return (
    <p className="text-xs text-[var(--nyto-text-muted)]">
      Install prompt appears automatically in Chromium/Android browsers, or package the production
      build directly with a website-to-APK wrapper.
    </p>
  );
};

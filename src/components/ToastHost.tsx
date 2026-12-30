import React from 'react';
import { X } from 'lucide-react';
import { useNyto } from '../context/NytoContext';

export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useNyto();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl nyto-surface-elevated px-4 py-3 text-sm text-[var(--nyto-text)] shadow-lg"
        >
          <span className="truncate">{toast.message}</span>
          <div className="flex items-center gap-1 shrink-0">
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-semibold text-[var(--nyto-accent-text)] hover:bg-[var(--nyto-accent-soft)] cursor-pointer whitespace-nowrap shrink-0"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1.5 rounded-md text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

import React from 'react';
import {
  CheckSquare,
  FileText,
  Home,
  Plus,
  Settings,
  SunMedium,
  WifiOff,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import { NavSection } from '../types/nyto';
import { getLocalTodayISO } from '../utils/dates';
import { useOnlineStatus } from '../utils/pwa';
import { NytoLogo } from './NytoLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'today', label: 'Today', icon: SunMedium },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    activeSection,
    setActiveSection,
    activeNoteId,
    focusMode,
    tasks,
    notes,
    storageAvailable,
    storageError,
    createAndOpenNote,
  } = useNyto();
  const isOnline = useOnlineStatus();

  const today = getLocalTodayISO();
  const openTodayCount = tasks.filter(
    (t) => !t.completed && (t.dueDate === today || t.focusedToday)
  ).length;
  const openTaskCount = tasks.filter((t) => !t.completed).length;

  // Hide mobile chrome when distraction-free editor or focus mode is active
  const hideMobileEditorChrome = activeSection === 'notes' && activeNoteId !== null;
  const hideChromeForFocus = activeSection === 'today' && focusMode;

  const getBadgeCount = (id: NavSection): number => {
    if (id === 'today') return openTodayCount;
    if (id === 'tasks') return openTaskCount;
    if (id === 'notes') return notes.length;
    return 0;
  };

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col md:flex-row">
      {/* Desktop adaptive sidebar */}
      {!hideChromeForFocus && (
        <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 shrink-0 border-r border-[var(--nyto-border)] nyto-nav-glass sticky top-0 h-[100dvh]">
          <div className="px-5 pt-6 pb-5 border-b border-[var(--nyto-border)]">
            <button
              type="button"
              onClick={() => setActiveSection('home')}
              className="flex items-center cursor-pointer rounded-md"
              aria-label="Go to NYTO Home"
            >
              <NytoLogo size={36} showWordmark />
            </button>
            <p className="mt-2 text-xs text-[var(--nyto-text-muted)] leading-snug">
              Your mind. Your notes. Your day.
            </p>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const count = getBadgeCount(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--nyto-accent-soft)] text-[var(--nyto-accent-text)]'
                      : 'text-[var(--nyto-text-secondary)] hover:bg-[var(--nyto-surface-elevated)] hover:text-[var(--nyto-text)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count > 0 && (
                    <span
                      className={`text-xs nyto-tabular shrink-0 ${
                        isActive ? 'text-[var(--nyto-accent-text)]' : 'text-[var(--nyto-text-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="px-4 py-4 border-t border-[var(--nyto-border)] space-y-3">
            <button
              type="button"
              onClick={() => createAndOpenNote()}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-[#168BFF] hover:bg-[#0f7ae8] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New note</span>
            </button>
            <div className="flex flex-col gap-2">
              <PWAInstallButton compact />
              {!isOnline && (
                <div className="flex items-center gap-2 text-xs text-[var(--nyto-text-muted)]">
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Offline — saved locally</span>
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile header */}
        {!hideMobileEditorChrome && !hideChromeForFocus && (
          <header className="md:hidden sticky top-0 z-30 nyto-nav-glass border-b border-[var(--nyto-border)] pt-safe">
            <div className="h-12 px-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="flex items-center cursor-pointer"
                aria-label="NYTO Home"
              >
                <NytoLogo size={26} showWordmark />
              </button>
              <div className="flex items-center gap-2 shrink-0">
                {!isOnline && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--nyto-text-muted)] whitespace-nowrap"
                    aria-label="Offline mode"
                  >
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Offline</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => createAndOpenNote()}
                  aria-label="Create quick note"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-accent-text)] hover:bg-[var(--nyto-accent-soft)] cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Storage fallback warning only if IndexedDB fails */}
        {!storageAvailable && (
          <div
            role="alert"
            className="mx-4 mt-3 md:mx-8 px-4 py-2.5 rounded-lg bg-[var(--nyto-danger-soft)] border border-red-500/25 text-xs text-[var(--nyto-text)]"
          >
            Local storage warning: {storageError || 'IndexedDB is unavailable in this WebView.'}
          </div>
        )}

        <main
          className={`flex-1 min-w-0 w-full ${
            hideMobileEditorChrome || hideChromeForFocus
              ? ''
              : 'nyto-bottom-nav-pad md:pb-10'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation bar */}
      {!hideMobileEditorChrome && !hideChromeForFocus && (
        <nav
          aria-label="Bottom navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 nyto-nav-glass border-t border-[var(--nyto-border)] pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-stretch">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[var(--nyto-accent-text)]'
                      : 'text-[var(--nyto-text-muted)]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

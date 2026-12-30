import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import {
  BackupImportSummary,
  EditorFontSize,
  NoteSortMode,
  NYTO_VERSION,
  NytoBackupPayload,
  ThemeMode,
} from '../types/nyto';
import { validateBackupJson } from '../utils/backup';
import { formatRelativeTimestamp } from '../utils/dates';
import { usePrefersReducedMotion } from '../utils/pwa';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    notes,
    tasks,
    folders,
    taskLists,
    tags,
    preferences,
    updatePreferences,
    exportBackup,
    restoreBackup,
    clearAllData,
    storageAvailable,
  } = useNyto();

  const osReducedMotion = usePrefersReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingBackup, setPendingBackup] = useState<NytoBackupPayload | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<BackupImportSummary | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSummary(null);
    setPendingBackup(null);

    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setImportError('Backup file is too large (maximum 15 MB).');
      return;
    }

    try {
      const text = await file.text();
      const validation = validateBackupJson(text);
      if (!validation.valid || !validation.payload) {
        setImportError(validation.error || 'Backup file could not be validated.');
        return;
      }
      setPendingBackup(validation.payload);
    } catch {
      setImportError('Unable to read the selected file.');
    }
  };

  const handleMergeRestore = async () => {
    if (!pendingBackup) return;
    const summary = await restoreBackup(pendingBackup, 'merge');
    setImportSummary(summary);
    setPendingBackup(null);
  };

  const handleReplaceRestore = async () => {
    if (!pendingBackup) return;
    setConfirmReplaceOpen(false);
    const summary = await restoreBackup(pendingBackup, 'replace');
    setImportSummary(summary);
    setPendingBackup(null);
  };

  const themeOptions: Array<{ id: ThemeMode; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className={`w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 ${preferences.compactMode ? 'py-5 space-y-5' : 'py-6 sm:py-8 space-y-7'}`}>
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--nyto-text)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--nyto-text-muted)]">
          Appearance, motion, backups, and offline privacy controls.
        </p>
      </header>

      {/* Appearance & Motion */}
      <section className="nyto-surface rounded-2xl p-5 space-y-5">
        <h2 className="text-base font-semibold text-[var(--nyto-text)]">Appearance & motion</h2>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--nyto-text-secondary)]">Theme</p>
          <div className="grid grid-cols-3 gap-2">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = preferences.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void updatePreferences({ theme: opt.id })}
                  className={`min-h-[44px] px-3 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[var(--nyto-accent-soft)] border-[var(--nyto-accent)] text-[var(--nyto-accent-text)]'
                      : 'bg-[var(--nyto-bg)] border-[var(--nyto-border)] text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--nyto-border)] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[var(--nyto-text)]">Binary background</p>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              Subtle animated 0s and 1s. Pauses automatically when backgrounded.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.binaryAnimationEnabled}
            onClick={() =>
              void updatePreferences({
                binaryAnimationEnabled: !preferences.binaryAnimationEnabled,
              })
            }
            className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.binaryAnimationEnabled
                ? 'bg-[#168BFF]'
                : 'bg-[var(--nyto-border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.binaryAnimationEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {preferences.binaryAnimationEnabled && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="nyto-anim-intensity" className="text-[var(--nyto-text-secondary)]">
                Animation intensity
              </label>
              <span className="nyto-tabular text-[var(--nyto-text-muted)]">
                {preferences.binaryAnimationIntensity}%
              </span>
            </div>
            <input
              id="nyto-anim-intensity"
              type="range"
              min={10}
              max={100}
              step={5}
              value={preferences.binaryAnimationIntensity}
              onChange={(e) =>
                void updatePreferences({ binaryAnimationIntensity: Number(e.target.value) })
              }
              className="w-full accent-[#168BFF] cursor-pointer"
            />
          </div>
        )}

        <div className="pt-4 border-t border-[var(--nyto-border)] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[var(--nyto-text)]">Reduce motion</p>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              {osReducedMotion
                ? 'Device reduced-motion preference is active.'
                : 'Minimize transitions and disable background animation.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.reduceMotion || osReducedMotion}
            onClick={() =>
              void updatePreferences({ reduceMotion: !preferences.reduceMotion })
            }
            className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.reduceMotion || osReducedMotion
                ? 'bg-[#168BFF]'
                : 'bg-[var(--nyto-border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.reduceMotion || osReducedMotion ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Display Preferences */}
      <section className="nyto-surface rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-[var(--nyto-text)]">Display preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--nyto-text-secondary)]">Editor text size</span>
            <select
              value={preferences.editorFontSize}
              onChange={(e) =>
                void updatePreferences({ editorFontSize: e.target.value as EditorFontSize })
              }
              className="w-full min-h-[42px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)]"
            >
              <option value="sm">Compact (14px)</option>
              <option value="md">Comfortable (15px)</option>
              <option value="lg">Large (18px)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--nyto-text-secondary)]">Default note sort</span>
            <select
              value={preferences.defaultNoteSort}
              onChange={(e) =>
                void updatePreferences({ defaultNoteSort: e.target.value as NoteSortMode })
              }
              className="w-full min-h-[42px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)]"
            >
              <option value="updatedAt">Last modified</option>
              <option value="createdAt">Date created</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--nyto-text-secondary)]">
              Daily focus task limit
            </span>
            <select
              value={preferences.dailyFocusLimit}
              onChange={(e) =>
                void updatePreferences({ dailyFocusLimit: Number(e.target.value) })
              }
              className="w-full min-h-[42px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)]"
            >
              <option value={3}>3 tasks</option>
              <option value={5}>5 tasks</option>
              <option value={7}>7 tasks</option>
              <option value={10}>10 tasks</option>
            </select>
          </label>
        </div>

        <div className="pt-3 border-t border-[var(--nyto-border)] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[var(--nyto-text)]">Compact spacing</p>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              Fit more notes and tasks on screen at once.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.compactMode}
            onClick={() => void updatePreferences({ compactMode: !preferences.compactMode })}
            className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.compactMode ? 'bg-[#168BFF]' : 'bg-[var(--nyto-border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.compactMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--nyto-border)] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[var(--nyto-text)]">Show completed tasks</p>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              Display checked-off tasks inline in Today and All views.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showCompletedTasks}
            onClick={() =>
              void updatePreferences({ showCompletedTasks: !preferences.showCompletedTasks })
            }
            className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.showCompletedTasks
                ? 'bg-[#168BFF]'
                : 'bg-[var(--nyto-border-strong)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.showCompletedTasks ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="nyto-surface rounded-2xl p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--nyto-text)]">Backup & restore</h2>
          <p className="text-xs text-[var(--nyto-text-muted)]">
            Export all notes, tasks, folders, lists, tags, and preferences to a portable JSON file.
            {preferences.lastBackupAt
              ? ` Last exported ${formatRelativeTimestamp(preferences.lastBackupAt)}.`
              : ' No backup exported yet.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void exportBackup()}
            className="min-h-[44px] px-4 rounded-lg bg-[#168BFF] hover:bg-[#0f7ae8] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-lg nyto-surface hover:border-[var(--nyto-accent)] text-sm font-medium text-[var(--nyto-text)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[var(--nyto-accent-text)]" />
            <span>Import JSON backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importError && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--nyto-danger-soft)] border border-red-500/25 px-4 py-3 text-xs text-[var(--nyto-text)] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-[var(--nyto-danger)] shrink-0 mt-0.5" />
            <span>{importError}</span>
          </div>
        )}

        {pendingBackup && (
          <div className="rounded-xl bg-[var(--nyto-surface-elevated)] border border-[var(--nyto-border-strong)] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--nyto-text)]">
                Backup validated — choose how to restore
              </p>
              <p className="text-xs text-[var(--nyto-text-secondary)] nyto-tabular">
                Contains {pendingBackup.data.notes.length} notes · {pendingBackup.data.tasks.length}{' '}
                tasks · {pendingBackup.data.folders.length} folders ·{' '}
                {pendingBackup.data.taskLists.length} lists · {pendingBackup.data.tags.length} tags
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMergeRestore}
                className="min-h-[42px] px-4 rounded-lg bg-[#168BFF] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Merge with existing data
              </button>
              <button
                type="button"
                onClick={() => setConfirmReplaceOpen(true)}
                className="min-h-[42px] px-4 rounded-lg nyto-surface text-xs font-medium text-[var(--nyto-danger)] hover:bg-[var(--nyto-danger-soft)] cursor-pointer whitespace-nowrap"
              >
                Replace all local data
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[42px] px-3 text-xs text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {importSummary && (
          <div className="rounded-xl bg-[var(--nyto-accent-soft)] border border-[var(--nyto-accent)]/30 p-4 text-xs text-[var(--nyto-text)] space-y-1.5">
            <p className="font-semibold inline-flex items-center gap-1.5 text-[var(--nyto-accent-text)]">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Import complete ({importSummary.mode === 'replace' ? 'Replaced' : 'Merged'})
              </span>
            </p>
            <p className="nyto-tabular text-[var(--nyto-text-secondary)]">
              Notes: {importSummary.notesAdded} added, {importSummary.notesUpdated} updated,{' '}
              {importSummary.notesSkipped} skipped
            </p>
            <p className="nyto-tabular text-[var(--nyto-text-secondary)]">
              Tasks: {importSummary.tasksAdded} added, {importSummary.tasksUpdated} updated,{' '}
              {importSummary.tasksSkipped} skipped
            </p>
            <p className="nyto-tabular text-[var(--nyto-text-secondary)]">
              Folders added: {importSummary.foldersAdded} · Lists added:{' '}
              {importSummary.taskListsAdded} · Tags added: {importSummary.tagsAdded}
            </p>
          </div>
        )}

        <p className="text-xs text-[var(--nyto-text-muted)] pt-2 border-t border-[var(--nyto-border)]">
          Optional cloud sync (such as Google Drive backup) is intentionally excluded from this
          offline build so NYTO runs with zero accounts and zero network permissions.
        </p>
      </section>

      {/* Install & Local Data */}
      <section className="nyto-surface rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-[var(--nyto-text)]">App & installation</h2>
        <div className="space-y-2">
          <PWAInstallButton />
        </div>
        <div className="pt-3 border-t border-[var(--nyto-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[var(--nyto-text-secondary)] nyto-tabular">
            Stored on device: {notes.length} notes · {tasks.length} tasks · {folders.length}{' '}
            folders · {taskLists.length} lists · {tags.length} tags
          </div>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="min-h-[42px] px-4 rounded-lg text-xs font-medium text-[var(--nyto-danger)] bg-[var(--nyto-danger-soft)] hover:opacity-90 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear local data</span>
          </button>
        </div>
      </section>

      {/* Privacy & Version */}
      <section className="nyto-surface rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--nyto-text)] inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--nyto-accent-text)]" />
          <span>Privacy & about</span>
        </h2>
        <p className="text-xs leading-relaxed text-[var(--nyto-text-secondary)]">
          NYTO is strictly offline-first. Your notes, tasks, checklists, tags, and preferences stay
          inside your device's IndexedDB database. There are no accounts, no analytics, no trackers,
          no advertisements, and no background data uploads.
        </p>
        <p className="text-xs text-[var(--nyto-text-muted)] nyto-tabular">
          NYTO version {NYTO_VERSION} · Local database:{' '}
          {storageAvailable ? 'IndexedDB active' : 'Session fallback mode'}
        </p>
      </section>

      <ConfirmDialog
        open={confirmReplaceOpen}
        title="Replace all local data?"
        description="This will erase every note, task, folder, and list currently saved on this device and replace them with the contents of the backup file."
        confirmLabel="Replace data"
        destructive
        onConfirm={() => void handleReplaceRestore()}
        onCancel={() => setConfirmReplaceOpen(false)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local data?"
        description="This permanently removes all notes, tasks, folders, task lists, and tags stored on this device. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear everything"
        destructive
        onConfirm={() => {
          setConfirmClearOpen(false);
          void clearAllData();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};

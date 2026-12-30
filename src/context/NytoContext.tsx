import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loadInitialSnapshot, nytoDb } from '../db/nytoDb';
import {
  BackupImportSummary,
  DEFAULT_PREFERENCES,
  Folder,
  NavSection,
  Note,
  NytoBackupPayload,
  TagRecord,
  Task,
  TaskList,
  UserPreferences,
} from '../types/nyto';
import { applyBackupRestore, buildBackupPayload, downloadBackupJson } from '../utils/backup';
import { createId, normalizeTagName, tagIdFromName } from '../utils/ids';
import {
  hideNativeSplash,
  registerNativeBackHandler,
  syncNativeSystemBars,
} from '../utils/native';
import { usePrefersReducedMotion } from '../utils/pwa';

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NytoContextValue {
  ready: boolean;
  storageAvailable: boolean;
  storageError: string | null;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  activeNoteId: string | null;
  setActiveNoteId: (id: string | null) => void;
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
  notes: Note[];
  tasks: Task[];
  folders: Folder[];
  taskLists: TaskList[];
  tags: TagRecord[];
  preferences: UserPreferences;
  resolvedTheme: 'dark' | 'light';
  effectiveReducedMotion: boolean;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  showToast: (message: string, options?: { actionLabel?: string; onAction?: () => void }) => void;

  // Quick navigation helpers
  openNote: (id: string) => void;
  createAndOpenNote: (opts?: { folderId?: string | null; title?: string; content?: string }) => Note;
  openTaskInTasksView: () => void;

  // Notes CRUD
  saveNote: (note: Note) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  togglePinNote: (id: string) => Promise<void>;
  linkNoteTask: (noteId: string, taskId: string) => Promise<void>;
  unlinkNoteTask: (noteId: string, taskId: string) => Promise<void>;

  // Tasks CRUD
  createTask: (input: Partial<Task> & { title: string }) => Promise<Task>;
  updateTask: (task: Task) => Promise<void>;
  toggleTaskComplete: (id: string) => Promise<void>;
  toggleTaskFocusToday: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  dismissTaskReminder: (id: string) => Promise<void>;

  // Folders & Lists & Tags
  createFolder: (name: string) => Promise<Folder | null>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  createTaskList: (name: string) => Promise<TaskList | null>;
  renameTaskList: (id: string, name: string) => Promise<void>;
  deleteTaskList: (id: string) => Promise<void>;
  ensureTag: (name: string) => Promise<TagRecord | null>;

  // Preferences & Backup
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  exportBackup: () => Promise<string>;
  restoreBackup: (payload: NytoBackupPayload, mode: 'merge' | 'replace') => Promise<BackupImportSummary>;
  clearAllData: () => Promise<void>;
}

const NytoContext = createContext<NytoContextValue | null>(null);

const VALID_SECTIONS: NavSection[] = ['home', 'today', 'notes', 'tasks', 'settings'];

function getInitialSectionFromHash(): NavSection {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace(/^#/, '').toLowerCase() as NavSection;
  return VALID_SECTIONS.includes(hash) ? hash : 'home';
}

export const NytoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [activeSection, setActiveSectionState] = useState<NavSection>(getInitialSectionFromHash);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);
  const [tags, setTags] = useState<TagRecord[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const systemReducedMotion = usePrefersReducedMotion();
  const notifiedRemindersRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, options?: { actionLabel?: string; onAction?: () => void }) => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, message, ...options }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, options?.actionLabel ? 5500 : 3200);
    },
    []
  );

  // Safe persistence helper
  const persistSafe = useCallback(
    async (fn: () => Promise<void>) => {
      if (!storageAvailable) return;
      try {
        await fn();
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Unable to save changes to local device storage.'
        );
        showToast('Could not persist change to local storage.');
      }
    },
    [storageAvailable, showToast]
  );

  // Load IndexedDB snapshot on startup
  useEffect(() => {
    let active = true;
    loadInitialSnapshot().then((snapshot) => {
      if (!active) return;
      setNotes(snapshot.notes);
      setTasks(snapshot.tasks);
      setFolders(snapshot.folders);
      setTaskLists(snapshot.taskLists);
      setTags(snapshot.tags);
      setPreferences(snapshot.preferences);
      setStorageAvailable(snapshot.storageAvailable);
      setStorageError(snapshot.storageError);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track system theme preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    mq.addListener(handler);
    return () => mq.removeListener(handler);
  }, []);

  const resolvedTheme: 'dark' | 'light' =
    preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme;

  const effectiveReducedMotion = preferences.reduceMotion || systemReducedMotion;

  // Apply theme & reduced-motion class cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = resolvedTheme === 'dark';
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    root.classList.toggle('nyto-reduce-motion', effectiveReducedMotion);

    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#080D18' : '#F4F7FB');
    }

    try {
      localStorage.setItem('nyto-theme-cache', preferences.theme);
    } catch {
      // Ignore restricted storage
    }

    void syncNativeSystemBars(resolvedTheme);
  }, [resolvedTheme, preferences.theme, effectiveReducedMotion]);

  // Hide Capacitor native splash screen once IndexedDB workspace is ready
  useEffect(() => {
    if (!ready) return;
    void hideNativeSplash();
  }, [ready]);

  // Sync hash routing (APK WebView-safe — no pushState path mutation)
  const setActiveSection = useCallback((section: NavSection) => {
    setActiveSectionState(section);
    if (section !== 'today') {
      setFocusMode(false);
    }
    if (typeof window !== 'undefined' && window.location.hash !== `#${section}`) {
      window.location.hash = section;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = getInitialSectionFromHash();
      setActiveSectionState(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Android hardware back-button navigation via Capacitor App plugin
  useEffect(() => {
    return registerNativeBackHandler(() => {
      if (focusMode) {
        setFocusMode(false);
        return true;
      }
      if (activeSection === 'notes' && activeNoteId !== null) {
        setActiveNoteId(null);
        return true;
      }
      if (activeSection !== 'home') {
        setActiveSection('home');
        return true;
      }
      return false;
    });
  }, [focusMode, activeSection, activeNoteId, setActiveSection]);

  // Prevent accidental external navigation inside Android WebView
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('#') || href.startsWith('blob:') || anchor.hasAttribute('download')) {
        return;
      }
      if (/^https?:\/\//i.test(href) && !href.startsWith(window.location.origin)) {
        e.preventDefault();
        showToast('External links are disabled in offline mode.');
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [showToast]);

  // In-app active reminder check (honest foreground-only check)
  useEffect(() => {
    if (!ready) return;
    const checkReminders = () => {
      const nowMs = Date.now();
      for (const task of tasks) {
        if (task.completed || !task.reminderAt || task.reminderDismissed) continue;
        const reminderMs = Date.parse(task.reminderAt);
        if (Number.isNaN(reminderMs)) continue;
        const key = `${task.id}:${task.reminderAt}`;
        if (reminderMs <= nowMs && !notifiedRemindersRef.current.has(key)) {
          notifiedRemindersRef.current.add(key);
          showToast(`Reminder: ${task.title}`, {
            actionLabel: 'View',
            onAction: () => setActiveSection('tasks'),
          });
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            document.visibilityState === 'visible'
          ) {
            try {
              new Notification('NYTO Reminder', {
                body: task.title,
                tag: task.id,
              });
            } catch {
              // Ignore WebView Notification constructor errors
            }
          }
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [ready, tasks, showToast, setActiveSection]);

  // Notes CRUD
  const saveNote = useCallback(
    async (incoming: Note) => {
      const updated: Note = {
        ...incoming,
        tags: incoming.tags.map(normalizeTagName).filter(Boolean),
        updatedAt: new Date().toISOString(),
      };
      setNotes((prev) => {
        const idx = prev.findIndex((n) => n.id === updated.id);
        if (idx === -1) return [updated, ...prev];
        const copy = prev.slice();
        copy[idx] = updated;
        return copy;
      });

      if (updated.tags.length > 0) {
        setTags((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const additions: TagRecord[] = [];
          for (const name of updated.tags) {
            const id = tagIdFromName(name);
            if (id && !existingIds.has(id)) {
              existingIds.add(id);
              additions.push({ id, name, createdAt: updated.updatedAt });
            }
          }
          return additions.length ? [...prev, ...additions] : prev;
        });
      }

      await persistSafe(async () => {
        await nytoDb.saveNote(updated);
        if (updated.tags.length > 0) {
          await nytoDb.ensureTags(updated.tags);
        }
      });
    },
    [persistSafe]
  );

  const openNote = useCallback(
    (id: string) => {
      setActiveNoteId(id);
      setActiveSection('notes');
    },
    [setActiveSection]
  );

  const createAndOpenNote = useCallback(
    (opts?: { folderId?: string | null; title?: string; content?: string }): Note => {
      const now = new Date().toISOString();
      const note: Note = {
        id: createId('note'),
        title: opts?.title ?? '',
        content: opts?.content ?? '',
        folderId: opts?.folderId ?? null,
        tags: [],
        checklist: [],
        pinned: false,
        linkedTaskIds: [],
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [note, ...prev]);
      setActiveNoteId(note.id);
      setActiveSection('notes');
      void persistSafe(() => nytoDb.saveNote(note));
      return note;
    },
    [persistSafe, setActiveSection]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const target = notes.find((n) => n.id === id);
      if (!target) return;

      const affectedTasks = tasks.filter((t) => t.linkedNoteIds.includes(id));

      setNotes((prev) => prev.filter((n) => n.id !== id));
      setActiveNoteId((prev) => (prev === id ? null : prev));
      if (affectedTasks.length > 0) {
        setTasks((prev) =>
          prev.map((t) =>
            t.linkedNoteIds.includes(id)
              ? { ...t, linkedNoteIds: t.linkedNoteIds.filter((nid) => nid !== id) }
              : t
          )
        );
      }

      await persistSafe(async () => {
        await nytoDb.deleteNote(id);
        for (const t of affectedTasks) {
          await nytoDb.saveTask({
            ...t,
            linkedNoteIds: t.linkedNoteIds.filter((nid) => nid !== id),
          });
        }
      });

      showToast('Note deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          setNotes((prev) => [target, ...prev]);
          void persistSafe(() => nytoDb.saveNote(target));
        },
      });
    },
    [notes, tasks, persistSafe, showToast]
  );

  const togglePinNote = useCallback(
    async (id: string) => {
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      await saveNote({ ...target, pinned: !target.pinned });
    },
    [notes, saveNote]
  );

  const linkNoteTask = useCallback(
    async (noteId: string, taskId: string) => {
      const note = notes.find((n) => n.id === noteId);
      const task = tasks.find((t) => t.id === taskId);
      if (!note || !task) return;

      const nextNote: Note = {
        ...note,
        linkedTaskIds: note.linkedTaskIds.includes(taskId)
          ? note.linkedTaskIds
          : [...note.linkedTaskIds, taskId],
        updatedAt: new Date().toISOString(),
      };
      const nextTask: Task = {
        ...task,
        linkedNoteIds: task.linkedNoteIds.includes(noteId)
          ? task.linkedNoteIds
          : [...task.linkedNoteIds, noteId],
        updatedAt: new Date().toISOString(),
      };

      setNotes((prev) => prev.map((n) => (n.id === noteId ? nextNote : n)));
      setTasks((prev) => prev.map((t) => (t.id === taskId ? nextTask : t)));
      await persistSafe(async () => {
        await nytoDb.saveNote(nextNote);
        await nytoDb.saveTask(nextTask);
      });
    },
    [notes, tasks, persistSafe]
  );

  const unlinkNoteTask = useCallback(
    async (noteId: string, taskId: string) => {
      const note = notes.find((n) => n.id === noteId);
      const task = tasks.find((t) => t.id === taskId);
      const now = new Date().toISOString();

      if (note) {
        const nextNote: Note = {
          ...note,
          linkedTaskIds: note.linkedTaskIds.filter((id) => id !== taskId),
          updatedAt: now,
        };
        setNotes((prev) => prev.map((n) => (n.id === noteId ? nextNote : n)));
        await persistSafe(() => nytoDb.saveNote(nextNote));
      }
      if (task) {
        const nextTask: Task = {
          ...task,
          linkedNoteIds: task.linkedNoteIds.filter((id) => id !== noteId),
          updatedAt: now,
        };
        setTasks((prev) => prev.map((t) => (t.id === taskId ? nextTask : t)));
        await persistSafe(() => nytoDb.saveTask(nextTask));
      }
    },
    [notes, tasks, persistSafe]
  );

  // Tasks CRUD
  const createTask = useCallback(
    async (input: Partial<Task> & { title: string }): Promise<Task> => {
      const now = new Date().toISOString();
      const task: Task = {
        id: createId('task'),
        title: input.title.trim(),
        description: input.description ?? '',
        completed: input.completed ?? false,
        completedAt: input.completed ? now : null,
        priority: input.priority ?? 'medium',
        dueDate: input.dueDate ?? null,
        reminderAt: input.reminderAt ?? null,
        reminderDismissed: false,
        listId: input.listId ?? null,
        focusedToday: input.focusedToday ?? false,
        linkedNoteIds: input.linkedNoteIds ?? [],
        createdAt: now,
        updatedAt: now,
      };
      setTasks((prev) => [task, ...prev]);
      await persistSafe(() => nytoDb.saveTask(task));
      return task;
    },
    [persistSafe]
  );

  const updateTask = useCallback(
    async (incoming: Task) => {
      const updated: Task = {
        ...incoming,
        updatedAt: new Date().toISOString(),
      };
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      await persistSafe(() => nytoDb.saveTask(updated));
    },
    [persistSafe]
  );

  const toggleTaskComplete = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const completed = !target.completed;
      const updated: Task = {
        ...target,
        completed,
        completedAt: completed ? now : null,
        updatedAt: now,
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await persistSafe(() => nytoDb.saveTask(updated));
    },
    [tasks, persistSafe]
  );

  const toggleTaskFocusToday = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;
      const currentFocusedCount = tasks.filter((t) => t.focusedToday && !t.completed).length;
      if (!target.focusedToday && currentFocusedCount >= preferences.dailyFocusLimit) {
        showToast(`Daily focus limit is ${preferences.dailyFocusLimit} tasks. Unstar one first.`);
        return;
      }
      await updateTask({ ...target, focusedToday: !target.focusedToday });
    },
    [tasks, preferences.dailyFocusLimit, showToast, updateTask]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;

      const affectedNotes = notes.filter((n) => n.linkedTaskIds.includes(id));

      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (affectedNotes.length > 0) {
        setNotes((prev) =>
          prev.map((n) =>
            n.linkedTaskIds.includes(id)
              ? { ...n, linkedTaskIds: n.linkedTaskIds.filter((tid) => tid !== id) }
              : n
          )
        );
      }

      await persistSafe(async () => {
        await nytoDb.deleteTask(id);
        for (const n of affectedNotes) {
          await nytoDb.saveNote({
            ...n,
            linkedTaskIds: n.linkedTaskIds.filter((tid) => tid !== id),
          });
        }
      });

      showToast('Task deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          setTasks((prev) => [target, ...prev]);
          void persistSafe(() => nytoDb.saveTask(target));
        },
      });
    },
    [tasks, notes, persistSafe, showToast]
  );

  const dismissTaskReminder = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;
      await updateTask({ ...target, reminderDismissed: true });
    },
    [tasks, updateTask]
  );

  // Folders
  const createFolder = useCallback(
    async (rawName: string): Promise<Folder | null> => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return null;
      const existing = folders.find((f) => f.name.toLowerCase() === name.toLowerCase());
      if (existing) return existing;
      const now = new Date().toISOString();
      const folder: Folder = { id: createId('folder'), name, createdAt: now, updatedAt: now };
      setFolders((prev) => [...prev, folder]);
      await persistSafe(() => nytoDb.saveFolder(folder));
      return folder;
    },
    [folders, persistSafe]
  );

  const renameFolder = useCallback(
    async (id: string, rawName: string) => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return;
      const target = folders.find((f) => f.id === id);
      if (!target) return;
      const updated = { ...target, name, updatedAt: new Date().toISOString() };
      setFolders((prev) => prev.map((f) => (f.id === id ? updated : f)));
      await persistSafe(() => nytoDb.saveFolder(updated));
    },
    [folders, persistSafe]
  );

  const deleteFolder = useCallback(
    async (id: string) => {
      setFolders((prev) => prev.filter((f) => f.id !== id));
      const affected = notes.filter((n) => n.folderId === id);
      setNotes((prev) => prev.map((n) => (n.folderId === id ? { ...n, folderId: null } : n)));
      await persistSafe(async () => {
        await nytoDb.deleteFolder(id);
        for (const n of affected) {
          await nytoDb.saveNote({ ...n, folderId: null });
        }
      });
      showToast('Folder removed; notes kept in All Notes.');
    },
    [notes, persistSafe, showToast]
  );

  // Task Lists
  const createTaskList = useCallback(
    async (rawName: string): Promise<TaskList | null> => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return null;
      const existing = taskLists.find((l) => l.name.toLowerCase() === name.toLowerCase());
      if (existing) return existing;
      const now = new Date().toISOString();
      const list: TaskList = { id: createId('list'), name, createdAt: now, updatedAt: now };
      setTaskLists((prev) => [...prev, list]);
      await persistSafe(() => nytoDb.saveTaskList(list));
      return list;
    },
    [taskLists, persistSafe]
  );

  const renameTaskList = useCallback(
    async (id: string, rawName: string) => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return;
      const target = taskLists.find((l) => l.id === id);
      if (!target) return;
      const updated = { ...target, name, updatedAt: new Date().toISOString() };
      setTaskLists((prev) => prev.map((l) => (l.id === id ? updated : l)));
      await persistSafe(() => nytoDb.saveTaskList(updated));
    },
    [taskLists, persistSafe]
  );

  const deleteTaskList = useCallback(
    async (id: string) => {
      setTaskLists((prev) => prev.filter((l) => l.id !== id));
      const affected = tasks.filter((t) => t.listId === id);
      setTasks((prev) => prev.map((t) => (t.listId === id ? { ...t, listId: null } : t)));
      await persistSafe(async () => {
        await nytoDb.deleteTaskList(id);
        for (const t of affected) {
          await nytoDb.saveTask({ ...t, listId: null });
        }
      });
      showToast('List removed; tasks kept in All Tasks.');
    },
    [tasks, persistSafe, showToast]
  );

  const ensureTag = useCallback(
    async (rawName: string): Promise<TagRecord | null> => {
      const name = normalizeTagName(rawName);
      const id = tagIdFromName(name);
      if (!id) return null;
      const existing = tags.find((t) => t.id === id);
      if (existing) return existing;
      const rec: TagRecord = { id, name, createdAt: new Date().toISOString() };
      setTags((prev) => [...prev, rec]);
      await persistSafe(() => nytoDb.saveTag(rec));
      return rec;
    },
    [tags, persistSafe]
  );

  // Preferences
  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const updated: UserPreferences = {
        ...preferences,
        ...patch,
        id: 'default',
        initialized: true,
        updatedAt: new Date().toISOString(),
      };
      setPreferences(updated);
      await persistSafe(() => nytoDb.savePreferences(updated));
    },
    [preferences, persistSafe]
  );

  // Backup & Restore
  const exportBackup = useCallback(async (): Promise<string> => {
    const exportedAt = new Date().toISOString();
    const updatedPrefs: UserPreferences = { ...preferences, lastBackupAt: exportedAt, updatedAt: exportedAt };
    const payload = buildBackupPayload({
      notes,
      tasks,
      folders,
      taskLists,
      tags,
      preferences: updatedPrefs,
    });
    try {
      const { filename, method } = await downloadBackupJson(payload);
      setPreferences(updatedPrefs);
      await persistSafe(() => nytoDb.savePreferences(updatedPrefs));
      showToast(
        method === 'shared'
          ? `Backup ready to save: ${filename}`
          : `Backup exported: ${filename}`
      );
      return filename;
    } catch {
      showToast('Could not export backup file.');
      return '';
    }
  }, [notes, tasks, folders, taskLists, tags, preferences, persistSafe, showToast]);

  const restoreBackup = useCallback(
    async (payload: NytoBackupPayload, mode: 'merge' | 'replace'): Promise<BackupImportSummary> => {
      const { next, summary } = applyBackupRestore(
        { notes, tasks, folders, taskLists, tags, preferences },
        payload,
        mode
      );
      setNotes(next.notes);
      setTasks(next.tasks);
      setFolders(next.folders);
      setTaskLists(next.taskLists);
      setTags(next.tags);
      setPreferences(next.preferences);
      setActiveNoteId(null);
      await persistSafe(() => nytoDb.replaceAll(next));
      showToast(
        mode === 'replace'
          ? 'Backup restored (replaced local data).'
          : 'Backup merged with local data.'
      );
      return summary;
    },
    [notes, tasks, folders, taskLists, tags, preferences, persistSafe, showToast]
  );

  const clearAllData = useCallback(async () => {
    const nextPrefs: UserPreferences = {
      ...preferences,
      initialized: true,
      lastBackupAt: null,
      updatedAt: new Date().toISOString(),
    };
    setNotes([]);
    setTasks([]);
    setFolders([]);
    setTaskLists([]);
    setTags([]);
    setActiveNoteId(null);
    setPreferences(nextPrefs);
    await persistSafe(() => nytoDb.clearAll(nextPrefs));
    showToast('All local NYTO data has been cleared.');
  }, [preferences, persistSafe, showToast]);

  const openTaskInTasksView = useCallback(() => {
    setActiveSection('tasks');
  }, [setActiveSection]);

  const value = useMemo<NytoContextValue>(
    () => ({
      ready,
      storageAvailable,
      storageError,
      activeSection,
      setActiveSection,
      activeNoteId,
      setActiveNoteId,
      focusMode,
      setFocusMode,
      notes,
      tasks,
      folders,
      taskLists,
      tags,
      preferences,
      resolvedTheme,
      effectiveReducedMotion,
      toasts,
      dismissToast,
      showToast,
      openNote,
      createAndOpenNote,
      openTaskInTasksView,
      saveNote,
      deleteNote,
      togglePinNote,
      linkNoteTask,
      unlinkNoteTask,
      createTask,
      updateTask,
      toggleTaskComplete,
      toggleTaskFocusToday,
      deleteTask,
      dismissTaskReminder,
      createFolder,
      renameFolder,
      deleteFolder,
      createTaskList,
      renameTaskList,
      deleteTaskList,
      ensureTag,
      updatePreferences,
      exportBackup,
      restoreBackup,
      clearAllData,
    }),
    [
      ready,
      storageAvailable,
      storageError,
      activeSection,
      setActiveSection,
      activeNoteId,
      focusMode,
      notes,
      tasks,
      folders,
      taskLists,
      tags,
      preferences,
      resolvedTheme,
      effectiveReducedMotion,
      toasts,
      dismissToast,
      showToast,
      openNote,
      createAndOpenNote,
      openTaskInTasksView,
      saveNote,
      deleteNote,
      togglePinNote,
      linkNoteTask,
      unlinkNoteTask,
      createTask,
      updateTask,
      toggleTaskComplete,
      toggleTaskFocusToday,
      deleteTask,
      dismissTaskReminder,
      createFolder,
      renameFolder,
      deleteFolder,
      createTaskList,
      renameTaskList,
      deleteTaskList,
      ensureTag,
      updatePreferences,
      exportBackup,
      restoreBackup,
      clearAllData,
    ]
  );

  return <NytoContext.Provider value={value}>{children}</NytoContext.Provider>;
};

export function useNyto(): NytoContextValue {
  const ctx = useContext(NytoContext);
  if (!ctx) {
    throw new Error('useNyto must be used within a NytoProvider');
  }
  return ctx;
}

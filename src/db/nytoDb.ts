import {
  DEFAULT_PREFERENCES,
  Folder,
  Note,
  TagRecord,
  Task,
  TaskList,
  UserPreferences,
} from '../types/nyto';
import { addDaysISO, getLocalTodayISO } from '../utils/dates';
import { tagIdFromName } from '../utils/ids';

const DB_NAME = 'nyto_local_db';
const DB_VERSION = 1;

export const STORES = {
  notes: 'notes',
  tasks: 'tasks',
  folders: 'folders',
  taskLists: 'taskLists',
  tags: 'tags',
  preferences: 'preferences',
} as const;

export interface NytoSnapshot {
  notes: Note[];
  tasks: Task[];
  folders: Folder[];
  taskLists: TaskList[];
  tags: TagRecord[];
  preferences: UserPreferences;
  storageAvailable: boolean;
  storageError: string | null;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to open local database.'));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.notes)) {
        const store = db.createObjectStore(STORES.notes, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('folderId', 'folderId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.tasks)) {
        const store = db.createObjectStore(STORES.tasks, { keyPath: 'id' });
        store.createIndex('dueDate', 'dueDate', { unique: false });
        store.createIndex('listId', 'listId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.folders)) {
        db.createObjectStore(STORES.folders, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.taskLists)) {
        db.createObjectStore(STORES.taskLists, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.tags)) {
        db.createObjectStore(STORES.tags, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.preferences)) {
        db.createObjectStore(STORES.preferences, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Could not open IndexedDB storage.'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('Database upgrade blocked by another open tab.'));
    };
  });

  return dbPromise;
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error || new Error(`Failed reading ${storeName}`));
  });
}

function getByKey<T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error || new Error(`Failed reading key from ${storeName}`));
  });
}

function putRecord<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed saving to ${storeName}`));
    tx.onabort = () => reject(tx.error || new Error(`Save aborted in ${storeName}`));
  });
}

function deleteRecord(db: IDBDatabase, storeName: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed deleting from ${storeName}`));
  });
}

function createInitialSeed(): Omit<NytoSnapshot, 'storageAvailable' | 'storageError'> {
  const now = new Date();
  const isoNow = now.toISOString();
  const isoEarlier = new Date(now.getTime() - 1000 * 60 * 42).toISOString();
  const isoYesterday = new Date(now.getTime() - 1000 * 60 * 60 * 26).toISOString();
  const today = getLocalTodayISO(now);
  const tomorrow = addDaysISO(today, 1);
  const nextWeek = addDaysISO(today, 4);

  const folders: Folder[] = [
    { id: 'folder_personal', name: 'Personal', createdAt: isoYesterday, updatedAt: isoYesterday },
    { id: 'folder_projects', name: 'Projects', createdAt: isoYesterday, updatedAt: isoYesterday },
  ];

  const taskLists: TaskList[] = [
    { id: 'list_daily', name: 'Daily', createdAt: isoYesterday, updatedAt: isoYesterday },
    { id: 'list_work', name: 'Work', createdAt: isoYesterday, updatedAt: isoYesterday },
  ];

  const tags: TagRecord[] = [
    { id: 'welcome', name: 'Welcome', createdAt: isoYesterday },
    { id: 'focus', name: 'Focus', createdAt: isoYesterday },
    { id: 'ideas', name: 'Ideas', createdAt: isoYesterday },
  ];

  const notes: Note[] = [
    {
      id: 'note_welcome',
      title: 'Welcome to NYTO',
      content:
        'Your mind. Your notes. Your day.\n\nEverything you write here is stored locally on your device using IndexedDB. There are no accounts, no ads, and no background uploads.\n\nTap any note to open the distraction-free editor. Changes save automatically as you type, and you can link notes directly to your tasks so context is always one tap away.',
      folderId: 'folder_personal',
      tags: ['Welcome', 'Focus'],
      checklist: [
        { id: 'chk_1', text: 'Pin or organize notes into folders', done: true },
        { id: 'chk_2', text: 'Pick up to 3–5 priority tasks in Today', done: false },
        { id: 'chk_3', text: 'Export a JSON backup from Settings', done: false },
      ],
      pinned: true,
      linkedTaskIds: ['task_backup'],
      createdAt: isoYesterday,
      updatedAt: isoNow,
    },
    {
      id: 'note_weekly_plan',
      title: 'Weekly priorities & scratchpad',
      content:
        'Keep the week light and intentional.\n\n- Clear small admin tasks before noon\n- Protect one uninterrupted block for deep work\n- Capture loose thoughts quickly here, then promote real actions into Tasks.',
      folderId: 'folder_projects',
      tags: ['Ideas'],
      checklist: [
        { id: 'chk_4', text: 'Review open tasks from last week', done: false },
        { id: 'chk_5', text: 'Archive completed checklists', done: false },
      ],
      pinned: false,
      linkedTaskIds: ['task_plan_focus'],
      createdAt: isoYesterday,
      updatedAt: isoEarlier,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task_plan_focus',
      title: 'Choose top priorities for today',
      description: 'Open the Today view and star the few tasks that matter most before diving into details.',
      completed: false,
      completedAt: null,
      priority: 'high',
      dueDate: today,
      reminderAt: null,
      reminderDismissed: false,
      listId: 'list_daily',
      focusedToday: true,
      linkedNoteIds: ['note_weekly_plan'],
      createdAt: isoYesterday,
      updatedAt: isoNow,
    },
    {
      id: 'task_backup',
      title: 'Create your first offline JSON backup',
      description: 'Test exporting your local data from Settings so you always have a portable copy.',
      completed: false,
      completedAt: null,
      priority: 'medium',
      dueDate: today,
      reminderAt: null,
      reminderDismissed: false,
      listId: 'list_daily',
      focusedToday: true,
      linkedNoteIds: ['note_welcome'],
      createdAt: isoYesterday,
      updatedAt: isoEarlier,
    },
    {
      id: 'task_review_notes',
      title: 'Review pinned notes and tags',
      description: 'Organize ideas into folders that match how you think.',
      completed: true,
      completedAt: isoEarlier,
      priority: 'low',
      dueDate: today,
      reminderAt: null,
      reminderDismissed: false,
      listId: 'list_daily',
      focusedToday: false,
      linkedNoteIds: [],
      createdAt: isoYesterday,
      updatedAt: isoEarlier,
    },
    {
      id: 'task_next_milestone',
      title: 'Outline next project milestone',
      description: 'Break the next phase into small concrete steps.',
      completed: false,
      completedAt: null,
      priority: 'medium',
      dueDate: tomorrow,
      reminderAt: null,
      reminderDismissed: false,
      listId: 'list_work',
      focusedToday: false,
      linkedNoteIds: [],
      createdAt: isoYesterday,
      updatedAt: isoYesterday,
    },
    {
      id: 'task_tidy_workspace',
      title: 'Weekly tidy & archive check',
      description: 'Close finished tasks and keep your active list focused.',
      completed: false,
      completedAt: null,
      priority: 'low',
      dueDate: nextWeek,
      reminderAt: null,
      reminderDismissed: false,
      listId: 'list_daily',
      focusedToday: false,
      linkedNoteIds: [],
      createdAt: isoYesterday,
      updatedAt: isoYesterday,
    },
  ];

  const preferences: UserPreferences = {
    ...DEFAULT_PREFERENCES,
    initialized: true,
    updatedAt: isoNow,
  };

  return { notes, tasks, folders, taskLists, tags, preferences };
}

export async function loadInitialSnapshot(): Promise<NytoSnapshot> {
  try {
    const db = await openDatabase();
    const [notes, tasks, folders, taskLists, tags, savedPrefs] = await Promise.all([
      getAllFromStore<Note>(db, STORES.notes),
      getAllFromStore<Task>(db, STORES.tasks),
      getAllFromStore<Folder>(db, STORES.folders),
      getAllFromStore<TaskList>(db, STORES.taskLists),
      getAllFromStore<TagRecord>(db, STORES.tags),
      getByKey<UserPreferences>(db, STORES.preferences, 'default'),
    ]);

    const isFirstRun =
      !savedPrefs?.initialized &&
      notes.length === 0 &&
      tasks.length === 0 &&
      folders.length === 0;

    if (isFirstRun) {
      const seed = createInitialSeed();
      await writeBulkData(db, seed, true);
      return {
        ...seed,
        storageAvailable: true,
        storageError: null,
      };
    }

    const mergedPrefs: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...(savedPrefs || {}),
      id: 'default',
      initialized: true,
    };

    if (!savedPrefs) {
      await putRecord(db, STORES.preferences, mergedPrefs);
    }

    return {
      notes,
      tasks,
      folders,
      taskLists,
      tags,
      preferences: mergedPrefs,
      storageAvailable: true,
      storageError: null,
    };
  } catch (err) {
    const seed = createInitialSeed();
    return {
      ...seed,
      storageAvailable: false,
      storageError:
        err instanceof Error
          ? err.message
          : 'Local IndexedDB storage is unavailable. Changes will only last for this session.',
    };
  }
}

function writeBulkData(
  db: IDBDatabase,
  payload: {
    notes: Note[];
    tasks: Task[];
    folders: Folder[];
    taskLists: TaskList[];
    tags: TagRecord[];
    preferences: UserPreferences;
  },
  clearFirst: boolean
): Promise<void> {
  return new Promise((resolve, reject) => {
    const storeNames = [
      STORES.notes,
      STORES.tasks,
      STORES.folders,
      STORES.taskLists,
      STORES.tags,
      STORES.preferences,
    ];
    const tx = db.transaction(storeNames, 'readwrite');

    if (clearFirst) {
      for (const name of storeNames) {
        tx.objectStore(name).clear();
      }
    }

    for (const f of payload.folders) tx.objectStore(STORES.folders).put(f);
    for (const l of payload.taskLists) tx.objectStore(STORES.taskLists).put(l);
    for (const t of payload.tags) tx.objectStore(STORES.tags).put(t);
    for (const n of payload.notes) tx.objectStore(STORES.notes).put(n);
    for (const t of payload.tasks) tx.objectStore(STORES.tasks).put(t);
    tx.objectStore(STORES.preferences).put(payload.preferences);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed writing local database transaction.'));
    tx.onabort = () => reject(tx.error || new Error('Database transaction aborted.'));
  });
}

export const nytoDb = {
  async saveNote(note: Note): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.notes, note);
  },
  async deleteNote(id: string): Promise<void> {
    const db = await openDatabase();
    await deleteRecord(db, STORES.notes, id);
  },
  async saveTask(task: Task): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.tasks, task);
  },
  async deleteTask(id: string): Promise<void> {
    const db = await openDatabase();
    await deleteRecord(db, STORES.tasks, id);
  },
  async saveFolder(folder: Folder): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.folders, folder);
  },
  async deleteFolder(id: string): Promise<void> {
    const db = await openDatabase();
    await deleteRecord(db, STORES.folders, id);
  },
  async saveTaskList(list: TaskList): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.taskLists, list);
  },
  async deleteTaskList(id: string): Promise<void> {
    const db = await openDatabase();
    await deleteRecord(db, STORES.taskLists, id);
  },
  async saveTag(tag: TagRecord): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.tags, tag);
  },
  async deleteTag(id: string): Promise<void> {
    const db = await openDatabase();
    await deleteRecord(db, STORES.tags, id);
  },
  async savePreferences(prefs: UserPreferences): Promise<void> {
    const db = await openDatabase();
    await putRecord(db, STORES.preferences, prefs);
  },
  async ensureTags(tagNames: string[]): Promise<TagRecord[]> {
    const db = await openDatabase();
    const now = new Date().toISOString();
    const created: TagRecord[] = [];
    for (const raw of tagNames) {
      const id = tagIdFromName(raw);
      if (!id) continue;
      const existing = await getByKey<TagRecord>(db, STORES.tags, id);
      if (!existing) {
        const rec: TagRecord = { id, name: raw.trim(), createdAt: now };
        await putRecord(db, STORES.tags, rec);
        created.push(rec);
      }
    }
    return created;
  },
  async replaceAll(payload: {
    notes: Note[];
    tasks: Task[];
    folders: Folder[];
    taskLists: TaskList[];
    tags: TagRecord[];
    preferences: UserPreferences;
  }): Promise<void> {
    const db = await openDatabase();
    await writeBulkData(db, payload, true);
  },
  async clearAll(keepPreferences: UserPreferences): Promise<void> {
    const db = await openDatabase();
    await writeBulkData(
      db,
      {
        notes: [],
        tasks: [],
        folders: [],
        taskLists: [],
        tags: [],
        preferences: { ...keepPreferences, initialized: true, updatedAt: new Date().toISOString() },
      },
      true
    );
  },
};

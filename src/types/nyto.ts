export type NavSection = 'home' | 'today' | 'notes' | 'tasks' | 'settings';

export type ThemeMode = 'dark' | 'light' | 'system';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskViewFilter = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';

export type NoteSortMode = 'updatedAt' | 'createdAt' | 'title';

export type EditorFontSize = 'sm' | 'md' | 'lg';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskList {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  folderId: string | null;
  tags: string[];
  checklist: ChecklistItem[];
  pinned: boolean;
  linkedTaskIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  completedAt: string | null;
  priority: TaskPriority;
  dueDate: string | null; // YYYY-MM-DD local date
  reminderAt: string | null; // YYYY-MM-DDTHH:mm local datetime
  reminderDismissed: boolean;
  listId: string | null;
  focusedToday: boolean;
  linkedNoteIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TagRecord {
  id: string; // normalized lowercase name
  name: string;
  createdAt: string;
}

export interface UserPreferences {
  id: 'default';
  theme: ThemeMode;
  binaryAnimationEnabled: boolean;
  binaryAnimationIntensity: number; // 10 - 100
  reduceMotion: boolean;
  compactMode: boolean;
  editorFontSize: EditorFontSize;
  showCompletedTasks: boolean;
  defaultNoteSort: NoteSortMode;
  dailyFocusLimit: number;
  lastBackupAt: string | null;
  initialized: boolean;
  updatedAt: string;
}

export interface NytoBackupPayload {
  app: 'NYTO';
  schemaVersion: 1;
  exportedAt: string;
  data: {
    notes: Note[];
    tasks: Task[];
    folders: Folder[];
    taskLists: TaskList[];
    tags: TagRecord[];
    preferences: UserPreferences;
  };
}

export interface BackupImportSummary {
  mode: 'merge' | 'replace';
  notesAdded: number;
  notesUpdated: number;
  notesSkipped: number;
  tasksAdded: number;
  tasksUpdated: number;
  tasksSkipped: number;
  foldersAdded: number;
  taskListsAdded: number;
  tagsAdded: number;
  preferencesUpdated: boolean;
}

export const NYTO_VERSION = '1.0.0';
export const NYTO_SCHEMA_VERSION = 1;

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'default',
  theme: 'dark',
  binaryAnimationEnabled: true,
  binaryAnimationIntensity: 35,
  reduceMotion: false,
  compactMode: false,
  editorFontSize: 'md',
  showCompletedTasks: true,
  defaultNoteSort: 'updatedAt',
  dailyFocusLimit: 5,
  lastBackupAt: null,
  initialized: false,
  updatedAt: new Date(0).toISOString(),
};

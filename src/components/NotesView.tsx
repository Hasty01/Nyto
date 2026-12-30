import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Folder as FolderIcon,
  FolderPlus,
  Link2,
  Pin,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import { ChecklistItem, Note, NoteSortMode } from '../types/nyto';
import { formatRelativeTimestamp, formatShortDate } from '../utils/dates';
import { createId, normalizeTagName } from '../utils/ids';

const DEBOUNCE_MS = 380;

export const NotesView: React.FC = () => {
  const {
    notes,
    tasks,
    folders,
    tags,
    preferences,
    activeNoteId,
    setActiveNoteId,
    createAndOpenNote,
    saveNote,
    deleteNote,
    togglePinNote,
    createFolder,
    deleteFolder,
    linkNoteTask,
    unlinkNoteTask,
    toggleTaskComplete,
    createTask,
  } = useNyto();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all'); // 'all' | 'unfiled' | folderId
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [sortMode, setSortMode] = useState<NoteSortMode>(preferences.defaultNoteSort);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Editor state (local draft for zero-lag typing + debounced IndexedDB save)
  const [draft, setDraft] = useState<Note | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [newChecklistText, setNewChecklistText] = useState('');
  const [newTagText, setNewTagText] = useState('');
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [newLinkedTaskTitle, setNewLinkedTaskTitle] = useState('');

  const saveTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef<Note | null>(null);

  const activeNote = useMemo(
    () => (activeNoteId ? notes.find((n) => n.id === activeNoteId) || null : null),
    [notes, activeNoteId]
  );

  // Flush pending draft before switching notes or unmounting
  const flushSave = () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (latestDraftRef.current) {
      const toSave = latestDraftRef.current;
      latestDraftRef.current = null;
      void saveNote(toSave);
    }
  };

  useEffect(() => {
    if (!activeNote) {
      setDraft(null);
      latestDraftRef.current = null;
      setSaveState('saved');
      return;
    }
    // Only reset draft when switching to a different note id
    if (!draft || draft.id !== activeNote.id) {
      flushSave();
      setDraft(activeNote);
      setSaveState('saved');
      setShowLinkPicker(false);
      setNewChecklistText('');
      setNewTagText('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id]);

  // Sync external structural updates (pin, linked tasks) into open draft
  useEffect(() => {
    if (!activeNote || !draft || activeNote.id !== draft.id) return;
    const pinnedChanged = activeNote.pinned !== draft.pinned;
    const linksChanged =
      activeNote.linkedTaskIds.length !== draft.linkedTaskIds.length ||
      activeNote.linkedTaskIds.some((id) => !draft.linkedTaskIds.includes(id));
    if (pinnedChanged || linksChanged) {
      setDraft((prev) =>
        prev
          ? { ...prev, pinned: activeNote.pinned, linkedTaskIds: activeNote.linkedTaskIds }
          : prev
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.pinned, activeNote?.linkedTaskIds]);

  useEffect(() => {
    const handleFlush = () => flushSave();
    const handleVisibility = () => {
      if (document.hidden) flushSave();
    };
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
      flushSave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleDraftUpdate = (updater: (prev: Note) => Note, immediate = false) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      latestDraftRef.current = next;
      setSaveState('saving');

      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (immediate) {
        latestDraftRef.current = null;
        void saveNote(next).then(() => setSaveState('saved'));
      } else {
        saveTimerRef.current = window.setTimeout(() => {
          const pending = latestDraftRef.current;
          latestDraftRef.current = null;
          saveTimerRef.current = null;
          if (pending) {
            void saveNote(pending).then(() => setSaveState('saved'));
          }
        }, DEBOUNCE_MS);
      }

      return next;
    });
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (selectedFolderId === 'unfiled' && note.folderId !== null) return false;
        if (
          selectedFolderId !== 'all' &&
          selectedFolderId !== 'unfiled' &&
          note.folderId !== selectedFolderId
        ) {
          return false;
        }
        if (
          selectedTag !== 'all' &&
          !note.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase())
        ) {
          return false;
        }
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((t) => t.toLowerCase().includes(q)) ||
          note.checklist.some((c) => c.text.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortMode === 'title') {
          return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
        }
        if (sortMode === 'createdAt') {
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        }
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [notes, searchQuery, selectedFolderId, selectedTag, sortMode]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createFolder(newFolderName);
    if (created) {
      setSelectedFolderId(created.id);
    }
    setNewFolderName('');
    setShowNewFolderInput(false);
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newChecklistText.trim();
    if (!text) return;
    const item: ChecklistItem = { id: createId('chk'), text, done: false };
    scheduleDraftUpdate((prev) => ({ ...prev, checklist: [...prev.checklist, item] }), true);
    setNewChecklistText('');
  };

  const handleToggleChecklistItem = (itemId: string) => {
    scheduleDraftUpdate(
      (prev) => ({
        ...prev,
        checklist: prev.checklist.map((item) =>
          item.id === itemId ? { ...item, done: !item.done } : item
        ),
      }),
      true
    );
  };

  const handleRemoveChecklistItem = (itemId: string) => {
    scheduleDraftUpdate(
      (prev) => ({
        ...prev,
        checklist: prev.checklist.filter((item) => item.id !== itemId),
      }),
      true
    );
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeTagName(newTagText);
    if (!normalized || !draft) return;
    if (draft.tags.some((t) => t.toLowerCase() === normalized.toLowerCase())) {
      setNewTagText('');
      return;
    }
    scheduleDraftUpdate((prev) => ({ ...prev, tags: [...prev.tags, normalized] }), true);
    setNewTagText('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    scheduleDraftUpdate(
      (prev) => ({
        ...prev,
        tags: prev.tags.filter((t) => t !== tagToRemove),
      }),
      true
    );
  };

  const handleCreateAndLinkTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const title = newLinkedTaskTitle.trim();
    if (!title) return;
    const created = await createTask({
      title,
      linkedNoteIds: [draft.id],
    });
    await linkNoteTask(draft.id, created.id);
    setNewLinkedTaskTitle('');
  };

  const editorTextSizeClass =
    preferences.editorFontSize === 'sm'
      ? 'text-sm leading-relaxed'
      : preferences.editorFontSize === 'lg'
      ? 'text-lg leading-relaxed'
      : 'text-[15px] leading-7';

  const linkedTasks = useMemo(() => {
    if (!draft) return [];
    return draft.linkedTaskIds
      .map((id) => tasks.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [draft, tasks]);

  const unlinkedTasks = useMemo(() => {
    if (!draft) return [];
    const set = new Set(draft.linkedTaskIds);
    return tasks.filter((t) => !set.has(t.id));
  }, [draft, tasks]);

  const folderNameById = (id: string | null) =>
    id ? folders.find((f) => f.id === id)?.name || '' : '';

  const showEditorMobile = activeNoteId !== null && draft !== null;

  return (
    <div className="w-full max-w-7xl mx-auto md:px-6 lg:px-8 md:py-6 h-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 md:gap-6 items-start">
        {/* Notes list & filters panel */}
        <section
          className={`lg:col-span-5 xl:col-span-4 space-y-4 px-4 pt-5 pb-4 md:p-0 ${
            showEditorMobile ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--nyto-text)]">
              Notes
            </h1>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewFolderInput((prev) => !prev)}
                aria-label="Create new folder"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg nyto-surface text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)] cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  flushSave();
                  createAndOpenNote({
                    folderId:
                      selectedFolderId !== 'all' && selectedFolderId !== 'unfiled'
                        ? selectedFolderId
                        : null,
                  });
                }}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#168BFF] hover:bg-[#0f7ae8] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>New note</span>
              </button>
            </div>
          </div>

          {showNewFolderInput && (
            <form onSubmit={handleCreateFolder} className="flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                className="flex-1 min-h-[42px] px-3 rounded-lg bg-[var(--nyto-surface)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
              />
              <button
                type="submit"
                disabled={!newFolderName.trim()}
                className="min-h-[42px] px-3.5 rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowNewFolderInput(false)}
                aria-label="Cancel new folder"
                className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Instant search + sort */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--nyto-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                aria-label="Search notes"
                className="w-full min-h-[42px] pl-9 pr-3 rounded-lg nyto-surface text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
              />
            </div>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as NoteSortMode)}
              aria-label="Sort notes"
              className="min-h-[42px] px-2.5 rounded-lg nyto-surface text-xs font-medium text-[var(--nyto-text-secondary)] cursor-pointer shrink-0"
            >
              <option value="updatedAt">Modified</option>
              <option value="createdAt">Created</option>
              <option value="title">Title</option>
            </select>
          </div>

          {/* Interactive folder filter bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedFolderId('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedFolderId === 'all'
                  ? 'bg-[var(--nyto-accent-soft)] text-[var(--nyto-accent-text)]'
                  : 'nyto-surface text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)]'
              }`}
            >
              All ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFolderId('unfiled')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedFolderId === 'unfiled'
                  ? 'bg-[var(--nyto-accent-soft)] text-[var(--nyto-accent-text)]'
                  : 'nyto-surface text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)]'
              }`}
            >
              Unfiled
            </button>
            {folders.map((folder) => {
              const count = notes.filter((n) => n.folderId === folder.id).length;
              const isSelected = selectedFolderId === folder.id;
              return (
                <div key={folder.id} className="inline-flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      isSelected
                        ? 'bg-[var(--nyto-accent-soft)] text-[var(--nyto-accent-text)]'
                        : 'nyto-surface text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)]'
                    }`}
                  >
                    <FolderIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{folder.name}</span>
                    <span className="nyto-tabular opacity-75">({count})</span>
                  </button>
                </div>
              );
            })}
          </div>

          {selectedFolderId !== 'all' && selectedFolderId !== 'unfiled' && (
            <div className="flex items-center justify-between text-xs text-[var(--nyto-text-muted)] px-1">
              <span>Filtering by folder: {folderNameById(selectedFolderId)}</span>
              <button
                type="button"
                onClick={() => {
                  void deleteFolder(selectedFolderId);
                  setSelectedFolderId('all');
                }}
                className="text-[var(--nyto-danger)] hover:underline cursor-pointer"
              >
                Remove folder
              </button>
            </div>
          )}

          {/* Optional tag filter row */}
          {tags.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedTag('all')}
                className={`min-h-[32px] px-2.5 rounded-md text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTag === 'all'
                    ? 'text-[var(--nyto-accent-text)] font-medium underline underline-offset-4'
                    : 'text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)]'
                }`}
              >
                All tags
              </button>
              {tags.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTag(selectedTag === t.name ? 'all' : t.name)}
                  className={`min-h-[32px] px-2.5 rounded-md text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedTag === t.name
                      ? 'text-[var(--nyto-accent-text)] font-medium underline underline-offset-4'
                      : 'text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)]'
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}

          {/* Notes list */}
          {filteredNotes.length === 0 ? (
            <div className="nyto-surface rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-[var(--nyto-text-secondary)]">
                {notes.length === 0
                  ? 'No notes yet. Create your first note to get started.'
                  : 'No notes match your current search or filter.'}
              </p>
              {notes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedFolderId('all');
                    setSelectedTag('all');
                  }}
                  className="min-h-[40px] px-4 rounded-lg nyto-surface-elevated text-xs font-medium text-[var(--nyto-text)] cursor-pointer"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => createAndOpenNote()}
                  className="min-h-[40px] px-4 rounded-lg bg-[#168BFF] text-white text-xs font-medium cursor-pointer"
                >
                  Create note
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2">
              {filteredNotes.map((note) => {
                const isSelected = activeNoteId === note.id;
                const fName = folderNameById(note.folderId);
                const doneChecks = note.checklist.filter((c) => c.done).length;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => {
                        flushSave();
                        setActiveNoteId(note.id);
                      }}
                      className={`w-full rounded-xl p-4 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--nyto-accent-soft)] border border-[var(--nyto-accent)]/40'
                          : 'nyto-surface hover:border-[var(--nyto-border-strong)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--nyto-text)] truncate">
                          {note.title || 'Untitled note'}
                        </h3>
                        {note.pinned && (
                          <Pin className="w-3.5 h-3.5 shrink-0 text-[var(--nyto-accent-text)] mt-0.5" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--nyto-text-secondary)] line-clamp-2 leading-relaxed">
                        {note.content.trim() ||
                          (note.checklist.length > 0
                            ? `${doneChecks}/${note.checklist.length} checklist items done`
                            : 'Empty note')}
                      </p>
                      <div className="mt-2 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[var(--nyto-text-muted)]">
                        <span className="nyto-tabular">{formatRelativeTimestamp(note.updatedAt)}</span>
                        {fName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{fName}</span>
                          </>
                        )}
                        {note.checklist.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="nyto-tabular">
                              {doneChecks}/{note.checklist.length} checks
                            </span>
                          </>
                        )}
                        {note.linkedTaskIds.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="nyto-tabular">
                              {note.linkedTaskIds.length} linked
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Full-screen distraction-free mobile editor / desktop right pane */}
        <section
          className={`lg:col-span-7 xl:col-span-8 ${
            showEditorMobile
              ? 'fixed inset-0 z-40 bg-[var(--nyto-bg)] flex flex-col lg:static lg:z-auto lg:bg-transparent lg:block'
              : 'hidden lg:block'
          }`}
        >
          {!draft ? (
            <div className="nyto-surface rounded-2xl min-h-[420px] flex flex-col items-center justify-center p-10 text-center space-y-4">
              <p className="text-base font-medium text-[var(--nyto-text)]">
                Select a note or start a fresh one
              </p>
              <p className="text-sm text-[var(--nyto-text-muted)] max-w-sm">
                Everything auto-saves to your device as you write, with checklists, tags, folders,
                and linked tasks.
              </p>
              <button
                type="button"
                onClick={() => createAndOpenNote()}
                className="min-h-[44px] px-5 rounded-lg bg-[#168BFF] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create note</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col h-full lg:h-auto lg:nyto-surface lg:rounded-2xl overflow-hidden">
              {/* Editor toolbar */}
              <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--nyto-border)] nyto-nav-glass pt-safe shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      flushSave();
                      setActiveNoteId(null);
                    }}
                    aria-label="Back to notes list"
                    className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text)] hover:bg-[var(--nyto-surface-elevated)] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <span className="text-xs text-[var(--nyto-text-muted)] whitespace-nowrap">
                    {saveState === 'saving' ? 'Saving...' : 'Saved locally'}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <select
                    value={draft.folderId || ''}
                    onChange={(e) =>
                      scheduleDraftUpdate(
                        (prev) => ({ ...prev, folderId: e.target.value || null }),
                        true
                      )
                    }
                    aria-label="Note folder"
                    className="min-h-[36px] max-w-[130px] px-2 rounded-lg bg-transparent border border-[var(--nyto-border)] text-xs text-[var(--nyto-text-secondary)] cursor-pointer"
                  >
                    <option value="">No folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void togglePinNote(draft.id)}
                    aria-label={draft.pinned ? 'Unpin note' : 'Pin note'}
                    className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg cursor-pointer transition-colors ${
                      draft.pinned
                        ? 'text-[var(--nyto-accent-text)] bg-[var(--nyto-accent-soft)]'
                        : 'text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)]'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (saveTimerRef.current) {
                        window.clearTimeout(saveTimerRef.current);
                        saveTimerRef.current = null;
                      }
                      latestDraftRef.current = null;
                      void deleteNote(draft.id);
                    }}
                    aria-label="Delete note"
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] hover:text-[var(--nyto-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable editor body */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-safe space-y-6">
                <div className="space-y-3">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) =>
                      scheduleDraftUpdate((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Untitled note"
                    aria-label="Note title"
                    className="w-full bg-transparent text-xl sm:text-2xl font-semibold tracking-tight text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)] focus:outline-none"
                  />
                  <p className="text-xs text-[var(--nyto-text-muted)] nyto-tabular">
                    Created {formatRelativeTimestamp(draft.createdAt)} · Updated{' '}
                    {formatRelativeTimestamp(draft.updatedAt)}
                  </p>
                  <textarea
                    value={draft.content}
                    onChange={(e) =>
                      scheduleDraftUpdate((prev) => ({ ...prev, content: e.target.value }))
                    }
                    placeholder="Start writing..."
                    aria-label="Note content"
                    rows={10}
                    className={`w-full min-h-[220px] bg-transparent text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)] resize-y focus:outline-none ${editorTextSizeClass}`}
                  />
                </div>

                {/* Checklist section */}
                <div className="pt-4 border-t border-[var(--nyto-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--nyto-text)] inline-flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-[var(--nyto-accent-text)]" />
                      <span>Checklist</span>
                    </h3>
                    {draft.checklist.length > 0 && (
                      <span className="text-xs nyto-tabular text-[var(--nyto-text-muted)]">
                        {draft.checklist.filter((c) => c.done).length}/{draft.checklist.length} done
                      </span>
                    )}
                  </div>

                  {draft.checklist.length > 0 && (
                    <ul className="space-y-1.5">
                      {draft.checklist.map((item) => (
                        <li key={item.id} className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleChecklistItem(item.id)}
                            aria-label={item.done ? `Uncheck ${item.text}` : `Check ${item.text}`}
                            className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              item.done
                                ? 'bg-[var(--nyto-accent)] border-[var(--nyto-accent)] text-[#080D18]'
                                : 'border-[var(--nyto-border-strong)] text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </button>
                          <input
                            type="text"
                            value={item.text}
                            onChange={(e) =>
                              scheduleDraftUpdate((prev) => ({
                                ...prev,
                                checklist: prev.checklist.map((c) =>
                                  c.id === item.id ? { ...c, text: e.target.value } : c
                                ),
                              }))
                            }
                            className={`flex-1 min-w-0 bg-transparent text-sm py-1 focus:outline-none ${
                              item.done
                                ? 'line-through text-[var(--nyto-text-muted)]'
                                : 'text-[var(--nyto-text)]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistItem(item.id)}
                            aria-label={`Remove checklist item ${item.text}`}
                            className="p-1.5 text-[var(--nyto-text-muted)] hover:text-[var(--nyto-danger)] cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleAddChecklist} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newChecklistText}
                      onChange={(e) => setNewChecklistText(e.target.value)}
                      placeholder="Add checklist item..."
                      className="flex-1 min-h-[40px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
                    />
                    <button
                      type="submit"
                      disabled={!newChecklistText.trim()}
                      className="min-h-[40px] px-3 rounded-lg nyto-surface-elevated disabled:opacity-50 text-xs font-medium text-[var(--nyto-text)] cursor-pointer whitespace-nowrap"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* Tags section */}
                <div className="pt-4 border-t border-[var(--nyto-border)] space-y-3">
                  <h3 className="text-sm font-semibold text-[var(--nyto-text)] inline-flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[var(--nyto-accent-text)]" />
                    <span>Tags</span>
                  </h3>
                  {draft.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      {draft.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 text-xs text-[var(--nyto-text-secondary)]"
                        >
                          <span>{tag}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="text-[var(--nyto-text-muted)] hover:text-[var(--nyto-danger)] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <form onSubmit={handleAddTag} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTagText}
                      onChange={(e) => setNewTagText(e.target.value)}
                      placeholder="Add a tag..."
                      className="flex-1 min-h-[40px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
                    />
                    <button
                      type="submit"
                      disabled={!newTagText.trim()}
                      className="min-h-[40px] px-3 rounded-lg nyto-surface-elevated disabled:opacity-50 text-xs font-medium text-[var(--nyto-text)] cursor-pointer whitespace-nowrap"
                    >
                      Add tag
                    </button>
                  </form>
                </div>

                {/* Linked tasks section */}
                <div className="pt-4 border-t border-[var(--nyto-border)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--nyto-text)] inline-flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-[var(--nyto-accent-text)]" />
                      <span>Linked tasks</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowLinkPicker((prev) => !prev)}
                      className="text-xs font-medium text-[var(--nyto-accent-text)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {showLinkPicker ? 'Close linker' : 'Link task'}
                    </button>
                  </div>

                  {linkedTasks.length === 0 ? (
                    <p className="text-xs text-[var(--nyto-text-muted)]">
                      No tasks linked to this note yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--nyto-border)]">
                      {linkedTasks.map((task) => (
                        <li key={task.id} className="py-2.5 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => toggleTaskComplete(task.id)}
                            aria-label={task.completed ? `Mark ${task.title} open` : `Complete ${task.title}`}
                            className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                              task.completed
                                ? 'bg-[var(--nyto-accent)] border-[var(--nyto-accent)] text-[#080D18]'
                                : 'border-[var(--nyto-border-strong)] text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </button>
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm truncate ${
                                task.completed
                                  ? 'line-through text-[var(--nyto-text-muted)]'
                                  : 'text-[var(--nyto-text)]'
                              }`}
                            >
                              {task.title}
                            </p>
                            {task.dueDate && (
                              <p className="text-[11px] text-[var(--nyto-text-muted)]">
                                {formatShortDate(task.dueDate)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => unlinkNoteTask(draft.id, task.id)}
                            aria-label={`Unlink ${task.title}`}
                            className="text-xs text-[var(--nyto-text-muted)] hover:text-[var(--nyto-danger)] px-2 py-1 cursor-pointer"
                          >
                            Unlink
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {showLinkPicker && (
                    <div className="space-y-3 pt-2">
                      <form onSubmit={handleCreateAndLinkTask} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newLinkedTaskTitle}
                          onChange={(e) => setNewLinkedTaskTitle(e.target.value)}
                          placeholder="Create & link a new task..."
                          className="flex-1 min-h-[40px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
                        />
                        <button
                          type="submit"
                          disabled={!newLinkedTaskTitle.trim()}
                          className="min-h-[40px] px-3 rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          Create
                        </button>
                      </form>

                      {unlinkedTasks.length > 0 && (
                        <div className="space-y-1 max-h-44 overflow-y-auto border-t border-[var(--nyto-border)] pt-2">
                          <p className="text-[11px] text-[var(--nyto-text-muted)] pb-1">
                            Or link an existing task:
                          </p>
                          {unlinkedTasks.slice(0, 12).map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => linkNoteTask(draft.id, task.id)}
                              className="w-full py-2 px-2 rounded-lg text-left text-xs text-[var(--nyto-text-secondary)] hover:bg-[var(--nyto-surface-elevated)] hover:text-[var(--nyto-text)] flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="truncate">{task.title}</span>
                              <span className="text-[var(--nyto-accent-text)] shrink-0">Link</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

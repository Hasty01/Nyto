import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  FileText,
  Pin,
  Plus,
  Star,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import {
  formatLongDate,
  formatRelativeTimestamp,
  formatShortDate,
  getGreeting,
  getLocalTodayISO,
  isOverdue,
} from '../utils/dates';

export const HomeView: React.FC = () => {
  const {
    notes,
    tasks,
    folders,
    preferences,
    setActiveSection,
    openNote,
    createAndOpenNote,
    createTask,
    toggleTaskComplete,
  } = useNyto();

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [showQuickTask, setShowQuickTask] = useState(false);

  const today = getLocalTodayISO();
  const greeting = getGreeting();
  const dateLabel = formatLongDate();

  const stats = useMemo(() => {
    const todayTasks = tasks.filter((t) => t.dueDate === today);
    const todayDone = todayTasks.filter((t) => t.completed).length;
    const overdueCount = tasks.filter((t) => isOverdue(t.dueDate, t.completed)).length;
    const totalDone = tasks.filter((t) => t.completed).length;
    const totalTasks = tasks.length;
    const pct = todayTasks.length
      ? Math.round((todayDone / todayTasks.length) * 100)
      : totalTasks > 0
      ? Math.round((totalDone / totalTasks) * 100)
      : 0;

    return {
      todayTotal: todayTasks.length,
      todayDone,
      overdueCount,
      totalDone,
      totalTasks,
      pct,
    };
  }, [tasks, today]);

  const focusTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.focusedToday && !t.completed)
        .sort((a, b) => {
          const rank = { high: 0, medium: 1, low: 2 };
          return rank[a.priority] - rank[b.priority];
        })
        .slice(0, preferences.dailyFocusLimit),
    [tasks, preferences.dailyFocusLimit]
  );

  const pinnedNotes = useMemo(
    () =>
      notes
        .filter((n) => n.pinned)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .slice(0, 4),
    [notes]
  );

  const recentNotes = useMemo(
    () =>
      notes
        .slice()
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .slice(0, 5),
    [notes]
  );

  const folderName = (folderId: string | null) =>
    folderId ? folders.find((f) => f.id === folderId)?.name || '' : '';

  const handleQuickTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    await createTask({ title, dueDate: today, priority: 'medium' });
    setQuickTaskTitle('');
    setShowQuickTask(false);
  };

  // SVG progress ring math
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.pct / 100);

  return (
    <div className={`w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 ${preferences.compactMode ? 'py-5 space-y-6' : 'py-6 sm:py-8 space-y-8'}`}>
      {/* Hero greeting + primary quick actions */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <p className="text-sm text-[var(--nyto-text-muted)]">{dateLabel}</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--nyto-text)] nyto-balance">
            {greeting}
          </h1>
          <p className="text-sm text-[var(--nyto-text-secondary)] max-w-lg">
            Your workspace is stored locally and ready offline.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => createAndOpenNote()}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#168BFF] hover:bg-[#0f7ae8] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New note</span>
          </button>
          <button
            type="button"
            onClick={() => setShowQuickTask((prev) => !prev)}
            className="min-h-[44px] px-4 py-2 rounded-lg nyto-surface hover:border-[var(--nyto-accent)] text-[var(--nyto-text)] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CheckSquare className="w-4 h-4 shrink-0 text-[var(--nyto-accent-text)]" />
            <span>New task</span>
          </button>
        </div>
      </section>

      {/* Inline quick task composer */}
      {showQuickTask && (
        <form onSubmit={handleQuickTaskSubmit} className="nyto-surface rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            autoFocus
            value={quickTaskTitle}
            onChange={(e) => setQuickTaskTitle(e.target.value)}
            placeholder="Add a task for today..."
            className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)] focus:border-[var(--nyto-accent)]"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowQuickTask(false)}
              className="min-h-[44px] px-3.5 rounded-lg text-sm text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!quickTaskTitle.trim()}
              className="min-h-[44px] px-4 rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              Add task
            </button>
          </div>
        </form>
      )}

      {/* Summary metrics strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveSection('today')}
          className="nyto-surface rounded-2xl p-5 flex items-center justify-between gap-4 text-left hover:border-[var(--nyto-border-strong)] transition-colors cursor-pointer"
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-[var(--nyto-text-muted)]">Today's progress</p>
            <p className="text-2xl font-semibold nyto-tabular text-[var(--nyto-text)]">
              {stats.todayDone}/{stats.todayTotal}
            </p>
            <p className="text-xs text-[var(--nyto-text-secondary)]">
              {stats.todayTotal === 0
                ? 'No tasks scheduled today'
                : stats.todayDone === stats.todayTotal
                ? 'All caught up for today'
                : `${stats.todayTotal - stats.todayDone} remaining today`}
            </p>
          </div>
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="var(--nyto-border-strong)"
                strokeWidth="4"
              />
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="var(--nyto-accent)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <span className="absolute text-xs font-semibold nyto-tabular text-[var(--nyto-text)]">
              {stats.pct}%
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('tasks')}
          className="nyto-surface rounded-2xl p-5 flex flex-col justify-between gap-2 text-left hover:border-[var(--nyto-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--nyto-text-muted)]">Task summary</p>
          <p className="text-2xl font-semibold nyto-tabular text-[var(--nyto-text)]">
            {stats.totalDone} completed
          </p>
          <p className="text-xs text-[var(--nyto-text-secondary)]">
            {stats.totalTasks - stats.totalDone} open
            {stats.overdueCount > 0 ? ` · ${stats.overdueCount} overdue` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('notes')}
          className="nyto-surface rounded-2xl p-5 flex flex-col justify-between gap-2 text-left hover:border-[var(--nyto-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--nyto-text-muted)]">Notes library</p>
          <p className="text-2xl font-semibold nyto-tabular text-[var(--nyto-text)]">
            {notes.length} {notes.length === 1 ? 'note' : 'notes'}
          </p>
          <p className="text-xs text-[var(--nyto-text-secondary)]">
            {pinnedNotes.length} pinned · {folders.length}{' '}
            {folders.length === 1 ? 'folder' : 'folders'}
          </p>
        </button>
      </section>

      {/* Main 2-column content area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily focus column */}
        <section className="lg:col-span-5 nyto-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[var(--nyto-text)]">Daily focus</h2>
              <p className="text-xs text-[var(--nyto-text-muted)]">
                Top priorities starred for today
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('today')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--nyto-accent-text)] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <span>Open Today</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {focusTasks.length === 0 ? (
            <div className="py-6 text-center space-y-3 border-t border-[var(--nyto-border)]">
              <p className="text-sm text-[var(--nyto-text-secondary)]">
                No priority tasks pinned for today yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveSection('today')}
                className="min-h-[40px] px-4 rounded-lg nyto-surface-elevated text-xs font-medium text-[var(--nyto-text)] cursor-pointer"
              >
                Choose today's focus
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
              {focusTasks.map((task) => (
                <li key={task.id} className="py-3 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    aria-label={`Complete task ${task.title}`}
                    className="mt-0.5 w-6 h-6 rounded-md border border-[var(--nyto-border-strong)] flex items-center justify-center shrink-0 hover:border-[var(--nyto-accent)] text-transparent hover:text-[var(--nyto-accent-text)] cursor-pointer transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--nyto-text)] leading-snug">
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--nyto-text-muted)]">
                      <span className="capitalize">{task.priority} priority</span>
                      {task.dueDate ? ` · ${formatShortDate(task.dueDate)}` : ''}
                    </p>
                  </div>
                  <Star className="w-4 h-4 shrink-0 text-[var(--nyto-accent)] fill-[var(--nyto-accent)] mt-0.5" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Pinned + Recently edited notes column */}
        <div className="lg:col-span-7 space-y-6">
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="text-base font-semibold text-[var(--nyto-text)] inline-flex items-center gap-2">
                  <Pin className="w-4 h-4 text-[var(--nyto-accent-text)]" />
                  <span>Pinned notes</span>
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {pinnedNotes.map((note) => {
                  const doneCount = note.checklist.filter((c) => c.done).length;
                  const fName = folderName(note.folderId);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => openNote(note.id)}
                      className="nyto-surface rounded-xl p-4 text-left hover:border-[var(--nyto-border-strong)] transition-colors flex flex-col gap-2 cursor-pointer"
                    >
                      <h3 className="text-sm font-semibold text-[var(--nyto-text)] truncate w-full">
                        {note.title || 'Untitled note'}
                      </h3>
                      <p className="text-xs text-[var(--nyto-text-secondary)] line-clamp-2 leading-relaxed">
                        {note.content.trim() ||
                          (note.checklist.length > 0
                            ? `${doneCount}/${note.checklist.length} checklist items complete`
                            : 'Empty note')}
                      </p>
                      <p className="mt-auto pt-1 text-xs text-[var(--nyto-text-muted)] truncate w-full">
                        {fName ? `${fName} · ` : ''}
                        {formatRelativeTimestamp(note.updatedAt)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="nyto-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--nyto-text)]">Recently edited</h2>
              <button
                type="button"
                onClick={() => setActiveSection('notes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--nyto-accent-text)] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
              >
                <span>All notes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentNotes.length === 0 ? (
              <div className="py-6 text-center space-y-3 border-t border-[var(--nyto-border)]">
                <p className="text-sm text-[var(--nyto-text-secondary)]">
                  Capture your first thought or checklist.
                </p>
                <button
                  type="button"
                  onClick={() => createAndOpenNote()}
                  className="min-h-[40px] px-4 rounded-lg bg-[#168BFF] text-white text-xs font-medium cursor-pointer"
                >
                  Create note
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
                {recentNotes.map((note) => {
                  const fName = folderName(note.folderId);
                  return (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={() => openNote(note.id)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 shrink-0 text-[var(--nyto-text-muted)]" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--nyto-text)] truncate">
                              {note.title || 'Untitled note'}
                            </p>
                            <p className="text-xs text-[var(--nyto-text-muted)] truncate">
                              {[fName, note.tags.slice(0, 2).join(', ')].filter(Boolean).join(' · ') ||
                                'No folder'}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-[var(--nyto-text-muted)] nyto-tabular shrink-0 whitespace-nowrap">
                          {formatRelativeTimestamp(note.updatedAt)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  Plus,
  Star,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import { formatLongDate, formatShortDate, getLocalTodayISO, isOverdue } from '../utils/dates';

export const TodayView: React.FC = () => {
  const {
    tasks,
    notes,
    preferences,
    focusMode,
    setFocusMode,
    createTask,
    createAndOpenNote,
    openNote,
    toggleTaskComplete,
    toggleTaskFocusToday,
    showToast,
  } = useNyto();

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');

  const today = getLocalTodayISO();
  const dateLabel = formatLongDate();

  const { focusedActive, focusedDone, otherToday, overdueTasks, progressPct, completedCount, totalCount } =
    useMemo(() => {
      const fActive = tasks
        .filter((t) => t.focusedToday && !t.completed)
        .sort((a, b) => {
          const rank = { high: 0, medium: 1, low: 2 };
          return rank[a.priority] - rank[b.priority];
        });
      const fDone = tasks.filter((t) => t.focusedToday && t.completed);
      const oToday = tasks.filter((t) => t.dueDate === today && !t.focusedToday);
      const overdue = tasks.filter((t) => isOverdue(t.dueDate, t.completed) && !t.focusedToday);

      const trackedMap = new Map<string, boolean>();
      for (const t of [...fActive, ...fDone, ...oToday]) {
        trackedMap.set(t.id, t.completed);
      }
      const total = trackedMap.size;
      const done = Array.from(trackedMap.values()).filter(Boolean).length;
      return {
        focusedActive: fActive,
        focusedDone: fDone,
        otherToday: oToday,
        overdueTasks: overdue,
        progressPct: total > 0 ? Math.round((done / total) * 100) : 0,
        completedCount: done,
        totalCount: total,
      };
    }, [tasks, today]);

  const recentQuickNotes = useMemo(
    () =>
      notes
        .slice()
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .slice(0, 3),
    [notes]
  );

  const handleAddFocusTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const canStar = focusedActive.length < preferences.dailyFocusLimit;
    await createTask({
      title,
      dueDate: today,
      priority: 'high',
      focusedToday: canStar,
    });
    if (!canStar) {
      showToast('Added to today (daily focus list is full).');
    }
    setNewTaskTitle('');
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickNoteTitle.trim();
    const content = quickNoteBody.trim();
    if (!title && !content) return;
    createAndOpenNote({ title: title || 'Quick note', content });
    setQuickNoteTitle('');
    setQuickNoteBody('');
  };

  if (focusMode) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-5 py-10 pt-safe pb-safe">
        <div className="w-full max-w-xl space-y-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[var(--nyto-accent-text)]">Focus mode</p>
              <h1 className="text-xl font-semibold text-[var(--nyto-text)]">{dateLabel}</h1>
            </div>
            <button
              type="button"
              onClick={() => setFocusMode(false)}
              className="min-h-[44px] px-3.5 rounded-lg nyto-surface text-xs font-medium text-[var(--nyto-text)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Exit focus</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--nyto-text-muted)]">
              <span>Daily progress</span>
              <span className="nyto-tabular">
                {completedCount}/{totalCount} completed ({progressPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--nyto-surface-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#22D3EE] to-[#168BFF] transition-transform origin-left duration-300"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </div>

          <div className="nyto-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--nyto-text)]">Important priorities</h2>
            {focusedActive.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-base font-medium text-[var(--nyto-text)]">
                  Focus list cleared.
                </p>
                <p className="text-sm text-[var(--nyto-text-muted)]">
                  Exit focus mode to pick more priorities or enjoy the rest of your day.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--nyto-border)]">
                {focusedActive.map((task) => (
                  <li key={task.id} className="py-4 flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      aria-label={`Mark ${task.title} complete`}
                      className="mt-0.5 w-7 h-7 rounded-lg border border-[var(--nyto-border-strong)] hover:border-[var(--nyto-accent)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Check className="w-4 h-4 text-transparent hover:text-[var(--nyto-accent-text)]" />
                    </button>
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-base font-medium text-[var(--nyto-text)] leading-snug">
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-sm text-[var(--nyto-text-secondary)]">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={handleAddFocusTask} className="flex items-center gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Capture a priority without leaving focus..."
              className="flex-1 min-h-[44px] px-4 rounded-xl nyto-surface text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
            />
            <button
              type="submit"
              disabled={!newTaskTitle.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              Add
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 ${preferences.compactMode ? 'py-5 space-y-6' : 'py-6 sm:py-8 space-y-8'}`}>
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-[var(--nyto-text-muted)]">{dateLabel}</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--nyto-text)]">
            Today
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setFocusMode(true)}
          className="min-h-[44px] px-4 py-2 rounded-lg nyto-surface hover:border-[var(--nyto-accent)] text-sm font-medium text-[var(--nyto-text)] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Maximize2 className="w-4 h-4 text-[var(--nyto-accent-text)]" />
          <span>Focus mode</span>
        </button>
      </header>

      {/* Progress bar */}
      <section className="nyto-surface rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--nyto-text)]">Daily progress</h2>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              Pick up to {preferences.dailyFocusLimit} starred priorities to keep today realistic.
            </p>
          </div>
          <span className="text-xl font-semibold nyto-tabular text-[var(--nyto-accent-text)]">
            {progressPct}%
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[var(--nyto-surface-elevated)] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#22D3EE] to-[#168BFF] transition-transform origin-left duration-300"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
        <p className="text-xs nyto-tabular text-[var(--nyto-text-secondary)]">
          {completedCount} of {totalCount} daily tasks completed · {focusedActive.length}/
          {preferences.dailyFocusLimit} focus slots active
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Top Priorities */}
          <section className="nyto-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--nyto-text)]">
                Important priorities
              </h2>
              <span className="text-xs nyto-tabular text-[var(--nyto-text-muted)]">
                {focusedActive.length}/{preferences.dailyFocusLimit}
              </span>
            </div>

            <form onSubmit={handleAddFocusTask} className="flex items-center gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a priority task for today..."
                className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="min-h-[44px] px-3.5 rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </form>

            {focusedActive.length === 0 && focusedDone.length === 0 ? (
              <p className="py-4 text-sm text-[var(--nyto-text-muted)] border-t border-[var(--nyto-border)]">
                Star tasks below or add one above to build your focused shortlist for today.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
                {[...focusedActive, ...focusedDone].map((task) => (
                  <li key={task.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      aria-label={task.completed ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                      className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        task.completed
                          ? 'bg-[var(--nyto-accent)] border-[var(--nyto-accent)] text-[#080D18]'
                          : 'border-[var(--nyto-border-strong)] hover:border-[var(--nyto-accent)] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          task.completed
                            ? 'line-through text-[var(--nyto-text-muted)]'
                            : 'text-[var(--nyto-text)]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--nyto-text-muted)]">
                        <span className="capitalize">{task.priority} priority</span>
                        {task.dueDate ? ` · ${formatShortDate(task.dueDate)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleTaskFocusToday(task.id)}
                      aria-label={`Remove ${task.title} from daily focus`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-accent)] hover:bg-[var(--nyto-accent-soft)] cursor-pointer shrink-0"
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Other tasks due today */}
          <section className="nyto-surface rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--nyto-text)]">Scheduled for today</h2>
            {otherToday.length === 0 ? (
              <p className="text-sm text-[var(--nyto-text-muted)] py-2">
                No additional tasks scheduled for today.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
                {otherToday.map((task) => (
                  <li key={task.id} className="py-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      aria-label={task.completed ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                        task.completed
                          ? 'bg-[var(--nyto-accent)] border-[var(--nyto-accent)] text-[#080D18]'
                          : 'border-[var(--nyto-border-strong)] hover:border-[var(--nyto-accent)] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                    <span
                      className={`flex-1 min-w-0 text-sm truncate ${
                        task.completed
                          ? 'line-through text-[var(--nyto-text-muted)]'
                          : 'text-[var(--nyto-text)]'
                      }`}
                    >
                      {task.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleTaskFocusToday(task.id)}
                      aria-label={`Star ${task.title} for daily focus`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] hover:text-[var(--nyto-accent)] cursor-pointer shrink-0"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Overdue tasks */}
          {overdueTasks.length > 0 && (
            <section className="nyto-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-[var(--nyto-danger)]">Overdue</h2>
              <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
                {overdueTasks.map((task) => (
                  <li key={task.id} className="py-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      aria-label={`Complete overdue task ${task.title}`}
                      className="w-6 h-6 rounded-md border border-[var(--nyto-border-strong)] hover:border-[var(--nyto-accent)] flex items-center justify-center shrink-0 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--nyto-text)] truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-[var(--nyto-danger)]">
                        Due {formatShortDate(task.dueDate)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleTaskFocusToday(task.id)}
                      aria-label={`Move ${task.title} into daily focus`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] hover:text-[var(--nyto-accent)] cursor-pointer shrink-0"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Quick notes column */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleSaveQuickNote} className="nyto-surface rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--nyto-text)]">Quick note</h2>
            <p className="text-xs text-[var(--nyto-text-muted)]">
              Capture a passing thought without switching screens.
            </p>
            <input
              type="text"
              value={quickNoteTitle}
              onChange={(e) => setQuickNoteTitle(e.target.value)}
              placeholder="Note title"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
            />
            <textarea
              rows={4}
              value={quickNoteBody}
              onChange={(e) => setQuickNoteBody(e.target.value)}
              placeholder="Write anything on your mind..."
              className="w-full p-3.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)] resize-y leading-relaxed"
            />
            <button
              type="submit"
              disabled={!quickNoteTitle.trim() && !quickNoteBody.trim()}
              className="w-full min-h-[44px] rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              Save & open note
            </button>
          </form>

          {recentQuickNotes.length > 0 && (
            <section className="nyto-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--nyto-text)]">Recent notes</h2>
              <ul className="divide-y divide-[var(--nyto-border)] border-t border-[var(--nyto-border)]">
                {recentQuickNotes.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openNote(n.id)}
                      className="w-full py-3 text-left hover:opacity-80 cursor-pointer"
                    >
                      <p className="text-sm font-medium text-[var(--nyto-text)] truncate">
                        {n.title || 'Untitled note'}
                      </p>
                      <p className="text-xs text-[var(--nyto-text-muted)] line-clamp-1 mt-0.5">
                        {n.content.trim() || 'Open note to view checklists'}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

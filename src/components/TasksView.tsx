import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Info,
  ListPlus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useNyto } from '../context/NytoContext';
import { Task, TaskPriority, TaskViewFilter } from '../types/nyto';
import {
  downloadTaskIcs,
  formatReminderLabel,
  formatShortDate,
  getLocalTodayISO,
  isDueToday,
  isOverdue,
  isUpcoming,
} from '../utils/dates';

const VIEW_TABS: Array<{ id: TaskViewFilter; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
];

export const TasksView: React.FC = () => {
  const {
    tasks,
    notes,
    taskLists,
    preferences,
    createTask,
    updateTask,
    toggleTaskComplete,
    toggleTaskFocusToday,
    deleteTask,
    linkNoteTask,
    unlinkNoteTask,
    openNote,
    createTaskList,
    deleteTaskList,
    showToast,
  } = useNyto();

  const [viewFilter, setViewFilter] = useState<TaskViewFilter>('today');
  const [selectedListId, setSelectedListId] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [showNewListInput, setShowNewListInput] = useState(false);
  const [newListName, setNewListName] = useState('');

  // Inline create task state
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newDueDate, setNewDueDate] = useState<string>(getLocalTodayISO());
  const [newReminderAt, setNewReminderAt] = useState<string>('');
  const [showAddDetails, setShowAddDetails] = useState(false);

  const today = getLocalTodayISO();

  const counts = useMemo(() => {
    return {
      today: tasks.filter((t) => (isDueToday(t.dueDate) || t.focusedToday) && !t.completed).length,
      upcoming: tasks.filter((t) => isUpcoming(t.dueDate, t.completed)).length,
      overdue: tasks.filter((t) => isOverdue(t.dueDate, t.completed)).length,
      completed: tasks.filter((t) => t.completed).length,
      all: tasks.length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const priorityRank = { high: 0, medium: 1, low: 2 };

    return tasks
      .filter((task) => {
        if (viewFilter === 'today') {
          if (!isDueToday(task.dueDate) && !task.focusedToday) return false;
          if (!preferences.showCompletedTasks && task.completed) return false;
        } else if (viewFilter === 'upcoming') {
          if (!isUpcoming(task.dueDate, task.completed)) return false;
        } else if (viewFilter === 'overdue') {
          if (!isOverdue(task.dueDate, task.completed)) return false;
        } else if (viewFilter === 'completed') {
          if (!task.completed) return false;
        } else if (viewFilter === 'all') {
          if (!preferences.showCompletedTasks && task.completed) return false;
        }

        if (selectedListId === 'unlisted' && task.listId !== null) return false;
        if (selectedListId !== 'all' && selectedListId !== 'unlisted' && task.listId !== selectedListId) {
          return false;
        }
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.focusedToday !== b.focusedToday) return a.focusedToday ? -1 : 1;
        if (priorityRank[a.priority] !== priorityRank[b.priority]) {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [tasks, viewFilter, selectedListId, priorityFilter, searchQuery, preferences.showCompletedTasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    await createTask({
      title,
      priority: newPriority,
      dueDate: newDueDate || null,
      reminderAt: newReminderAt || null,
      listId: selectedListId !== 'all' && selectedListId !== 'unlisted' ? selectedListId : null,
      focusedToday: viewFilter === 'today' && !newDueDate,
    });
    setNewTitle('');
    setNewReminderAt('');
    setShowAddDetails(false);
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createTaskList(newListName);
    if (created) {
      setSelectedListId(created.id);
    }
    setNewListName('');
    setShowNewListInput(false);
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are unavailable in this WebView. Use calendar export instead.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        showToast('Foreground reminders enabled while NYTO is open.');
      } else {
        showToast('Notification permission declined. Export .ics reminders for native alarms.');
      }
    } catch {
      showToast('Could not enable notifications in this browser.');
    }
  };

  const handleExportIcs = async (task: Task) => {
    try {
      const ok = await downloadTaskIcs(task);
      if (ok) {
        showToast('Calendar reminder (.ics) ready.');
      } else {
        showToast('Add a due date or reminder time first.');
      }
    } catch {
      showToast('Could not export calendar reminder.');
    }
  };

  const listNameById = (id: string | null) =>
    id ? taskLists.find((l) => l.id === id)?.name || '' : '';

  const priorityColor = (p: TaskPriority) =>
    p === 'high'
      ? 'text-[var(--nyto-danger)]'
      : p === 'medium'
      ? 'text-[var(--nyto-warning)]'
      : 'text-[var(--nyto-text-muted)]';

  return (
    <div className={`w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 ${preferences.compactMode ? 'py-5 space-y-5' : 'py-6 sm:py-8 space-y-6'}`}>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--nyto-text)]">
          Tasks
        </h1>
        <button
          type="button"
          onClick={() => setShowNewListInput((prev) => !prev)}
          className="min-h-[40px] px-3 rounded-lg nyto-surface text-xs font-medium text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ListPlus className="w-4 h-4" />
          <span>New list</span>
        </button>
      </header>

      {showNewListInput && (
        <form onSubmit={handleCreateList} className="flex items-center gap-2">
          <input
            type="text"
            autoFocus
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="List name (e.g. Errands, Reading)..."
            className="flex-1 min-h-[42px] px-3.5 rounded-lg nyto-surface text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
          />
          <button
            type="submit"
            disabled={!newListName.trim()}
            className="min-h-[42px] px-4 rounded-lg bg-[#168BFF] disabled:opacity-50 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setShowNewListInput(false)}
            aria-label="Cancel new list"
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Quick inline task creation form */}
      <form onSubmit={handleCreateTask} className="nyto-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a task..."
            aria-label="New task title"
            className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
          />
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="min-h-[44px] px-4 rounded-lg bg-[#168BFF] hover:bg-[#0f7ae8] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              aria-label="Task priority"
              className="min-h-[36px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text-secondary)] cursor-pointer"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              aria-label="Due date"
              className="min-h-[36px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text-secondary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddDetails((prev) => !prev)}
            className="text-xs font-medium text-[var(--nyto-accent-text)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {showAddDetails ? 'Hide reminder' : 'Add reminder'}
          </button>
        </div>

        {showAddDetails && (
          <div className="pt-2 border-t border-[var(--nyto-border)] space-y-2">
            <label className="block text-xs text-[var(--nyto-text-secondary)] space-y-1">
              <span>Optional reminder (triggers while app is open)</span>
              <input
                type="datetime-local"
                value={newReminderAt}
                onChange={(e) => setNewReminderAt(e.target.value)}
                className="w-full sm:w-auto min-h-[40px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text)]"
              />
            </label>
          </div>
        )}
      </form>

      {/* View tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {VIEW_TABS.map((tab) => {
          const active = viewFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[var(--nyto-accent-soft)] text-[var(--nyto-accent-text)]'
                  : 'nyto-surface text-[var(--nyto-text-secondary)] hover:text-[var(--nyto-text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="nyto-tabular opacity-75">{counts[tab.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Search + Priority + List filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--nyto-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg nyto-surface text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)]"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={selectedListId}
            onChange={(e) => setSelectedListId(e.target.value)}
            aria-label="Filter by task list"
            className="flex-1 sm:flex-none min-h-[42px] px-3 rounded-lg nyto-surface text-xs text-[var(--nyto-text-secondary)] cursor-pointer"
          >
            <option value="all">All lists</option>
            <option value="unlisted">No list</option>
            {taskLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="flex-1 sm:flex-none min-h-[42px] px-3 rounded-lg nyto-surface text-xs text-[var(--nyto-text-secondary)] cursor-pointer"
          >
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {selectedListId !== 'all' && selectedListId !== 'unlisted' && (
        <div className="flex items-center justify-between text-xs text-[var(--nyto-text-muted)] px-1">
          <span>List: {listNameById(selectedListId)}</span>
          <button
            type="button"
            onClick={() => {
              void deleteTaskList(selectedListId);
              setSelectedListId('all');
            }}
            className="text-[var(--nyto-danger)] hover:underline cursor-pointer"
          >
            Remove list
          </button>
        </div>
      )}

      {/* Honest platform reminder limitation notice */}
      <div className="nyto-surface rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--nyto-text-secondary)]">
        <p className="flex items-start gap-2 leading-relaxed">
          <Info className="w-4 h-4 shrink-0 text-[var(--nyto-accent-text)] mt-0.5" />
          <span>
            Web apps and Android WebViews cannot reliably wake background alarms when closed.
            In-app reminders fire while NYTO is open; for guaranteed device alarms, tap the
            calendar export button inside any task to save an .ics alert.
          </span>
        </p>
        <button
          type="button"
          onClick={handleRequestBrowserNotifications}
          className="text-xs font-medium text-[var(--nyto-accent-text)] hover:underline cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          Enable open-app alerts
        </button>
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="nyto-surface rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--nyto-text)]">No tasks in this view</p>
          <p className="text-xs text-[var(--nyto-text-muted)]">
            {viewFilter === 'overdue'
              ? 'Nothing is overdue right now.'
              : 'Add a task above or switch tabs to browse other lists.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredTasks.map((task) => {
            const expanded = expandedTaskId === task.id;
            const overdue = isOverdue(task.dueDate, task.completed);
            const linkedNotes = task.linkedNoteIds
              .map((id) => notes.find((n) => n.id === id))
              .filter((n): n is NonNullable<typeof n> => Boolean(n));
            const unlinkedNotes = notes.filter((n) => !task.linkedNoteIds.includes(n.id));
            const lName = listNameById(task.listId);

            return (
              <li key={task.id} className="nyto-surface rounded-xl overflow-hidden">
                <div className="p-3.5 sm:p-4 flex items-start gap-3">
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

                  <button
                    type="button"
                    onClick={() => setExpandedTaskId(expanded ? null : task.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p
                      className={`text-sm font-medium leading-snug ${
                        task.completed
                          ? 'line-through text-[var(--nyto-text-muted)]'
                          : 'text-[var(--nyto-text)]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[var(--nyto-text-muted)]">
                      <span className={`capitalize font-medium ${priorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                      {task.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={overdue ? 'text-[var(--nyto-danger)] font-medium' : ''}>
                            {overdue ? `Overdue (${formatShortDate(task.dueDate)})` : formatShortDate(task.dueDate)}
                          </span>
                        </>
                      )}
                      {lName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{lName}</span>
                        </>
                      )}
                      {task.reminderAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Bell className="w-3 h-3" />
                            <span>{formatReminderLabel(task.reminderAt)}</span>
                          </span>
                        </>
                      )}
                      {linkedNotes.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {linkedNotes.length} {linkedNotes.length === 1 ? 'note' : 'notes'}
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskFocusToday(task.id)}
                      aria-label={task.focusedToday ? 'Remove from daily focus' : 'Add to daily focus'}
                      className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg cursor-pointer ${
                        task.focusedToday
                          ? 'text-[var(--nyto-accent)]'
                          : 'text-[var(--nyto-text-muted)] hover:text-[var(--nyto-accent)]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${task.focusedToday ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedTaskId(expanded ? null : task.id)}
                      aria-label={expanded ? 'Collapse task details' : 'Edit task details'}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline edit drawer */}
                {expanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--nyto-border)] space-y-4 bg-[var(--nyto-surface-elevated)]/40">
                    <div className="space-y-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">Title</span>
                        <input
                          type="text"
                          value={task.title}
                          onChange={(e) =>
                            void updateTask({ ...task, title: e.target.value })
                          }
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">Description</span>
                        <textarea
                          rows={2}
                          value={task.description}
                          onChange={(e) =>
                            void updateTask({ ...task, description: e.target.value })
                          }
                          placeholder="Add notes or context..."
                          className="w-full p-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-sm text-[var(--nyto-text)] placeholder:text-[var(--nyto-text-muted)] resize-y"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">Priority</span>
                        <select
                          value={task.priority}
                          onChange={(e) =>
                            void updateTask({ ...task, priority: e.target.value as TaskPriority })
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text)]"
                        >
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">List</span>
                        <select
                          value={task.listId || ''}
                          onChange={(e) =>
                            void updateTask({ ...task, listId: e.target.value || null })
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text)]"
                        >
                          <option value="">No list</option>
                          {taskLists.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">Due date</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={task.dueDate || ''}
                            onChange={(e) =>
                              void updateTask({ ...task, dueDate: e.target.value || null })
                            }
                            className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text)]"
                          />
                          {task.dueDate && (
                            <button
                              type="button"
                              onClick={() => void updateTask({ ...task, dueDate: null })}
                              aria-label="Clear due date"
                              className="min-h-[40px] min-w-[32px] inline-flex items-center justify-center text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <label className="block space-y-1 flex-1">
                        <span className="text-xs text-[var(--nyto-text-muted)]">
                          In-app reminder
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="datetime-local"
                            value={task.reminderAt || ''}
                            onChange={(e) =>
                              void updateTask({
                                ...task,
                                reminderAt: e.target.value || null,
                                reminderDismissed: false,
                              })
                            }
                            className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text)]"
                          />
                          {task.reminderAt && (
                            <button
                              type="button"
                              onClick={() =>
                                void updateTask({
                                  ...task,
                                  reminderAt: null,
                                  reminderDismissed: false,
                                })
                              }
                              aria-label="Clear reminder"
                              className="min-h-[40px] min-w-[32px] inline-flex items-center justify-center text-[var(--nyto-text-muted)] hover:text-[var(--nyto-text)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleExportIcs(task)}
                        disabled={!task.dueDate && !task.reminderAt}
                        className="min-h-[40px] px-3.5 rounded-lg nyto-surface disabled:opacity-45 text-xs font-medium text-[var(--nyto-text)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[var(--nyto-accent-text)]" />
                        <span>Save .ics alarm</span>
                      </button>
                    </div>

                    {/* Linked notes */}
                    <div className="space-y-2 pt-2 border-t border-[var(--nyto-border)]">
                      <p className="text-xs font-medium text-[var(--nyto-text-secondary)]">
                        Linked notes
                      </p>
                      {linkedNotes.length > 0 && (
                        <ul className="space-y-1">
                          {linkedNotes.map((n) => (
                            <li
                              key={n.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => openNote(n.id)}
                                className="inline-flex items-center gap-1.5 text-[var(--nyto-accent-text)] hover:underline truncate cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{n.title || 'Untitled note'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void unlinkNoteTask(n.id, task.id)}
                                className="text-[var(--nyto-text-muted)] hover:text-[var(--nyto-danger)] cursor-pointer shrink-0"
                              >
                                Unlink
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {unlinkedNotes.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (!e.target.value) return;
                            void linkNoteTask(e.target.value, task.id);
                            e.target.value = '';
                          }}
                          aria-label="Link a note to this task"
                          className="min-h-[38px] w-full sm:w-auto px-3 rounded-lg bg-[var(--nyto-bg)] border border-[var(--nyto-border)] text-xs text-[var(--nyto-text-secondary)] cursor-pointer"
                        >
                          <option value="">+ Link an existing note...</option>
                          {unlinkedNotes.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.title || 'Untitled note'}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--nyto-border)]">
                      <span className="text-[11px] text-[var(--nyto-text-muted)]">
                        {today === task.dueDate ? 'Due today' : task.completed ? 'Completed' : 'Saved locally'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteTask(task.id)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[var(--nyto-danger)] hover:bg-[var(--nyto-danger-soft)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete task</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

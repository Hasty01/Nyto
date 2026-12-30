/**
 * Local-timezone date helpers avoiding UTC off-by-one bugs on mobile devices.
 */
export function getLocalTodayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalTodayISO(dt);
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatLongDate(date: Date = new Date()): string {
  try {
    return date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return date.toDateString();
  }
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const today = getLocalTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const yesterday = addDaysISO(today, -1);

  if (isoDate === today) return 'Today';
  if (isoDate === tomorrow) return 'Tomorrow';
  if (isoDate === yesterday) return 'Yesterday';

  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;

  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const sameYear = dt.getFullYear() === new Date().getFullYear();
  try {
    return dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(sameYear ? {} : { year: 'numeric' }),
    });
  } catch {
    return isoDate;
  }
}

export function formatRelativeTimestamp(isoTimestamp: string): string {
  const time = Date.parse(isoTimestamp);
  if (Number.isNaN(time)) return '';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortDate(getLocalTodayISO(new Date(time)));
}

export function formatReminderLabel(reminderAt: string | null): string {
  if (!reminderAt) return '';
  const dt = new Date(reminderAt);
  if (Number.isNaN(dt.getTime())) return reminderAt;
  const dateLabel = formatShortDate(getLocalTodayISO(dt));
  try {
    const timeLabel = dt.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${dateLabel} at ${timeLabel}`;
  } catch {
    return reminderAt;
  }
}

export function isOverdue(dueDate: string | null, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  return dueDate < getLocalTodayISO();
}

export function isDueToday(dueDate: string | null): boolean {
  if (!dueDate) return false;
  return dueDate === getLocalTodayISO();
}

export function isUpcoming(dueDate: string | null, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  return dueDate > getLocalTodayISO();
}

/**
 * Exports a single task reminder as a standard .ics calendar event file
 * so Android/iOS/desktop calendars can trigger reliable background alarms.
 */
export function downloadTaskIcs(task: {
  id: string;
  title: string;
  description: string;
  reminderAt: string | null;
  dueDate: string | null;
}): boolean {
  let dtStart: Date;
  if (task.reminderAt) {
    dtStart = new Date(task.reminderAt);
  } else if (task.dueDate) {
    const [y, m, d] = task.dueDate.split('-').map(Number);
    dtStart = new Date(y, m - 1, d, 9, 0, 0);
  } else {
    return false;
  }

  if (Number.isNaN(dtStart.getTime())) return false;
  const dtEnd = new Date(dtStart.getTime() + 30 * 60 * 1000);

  const toIcsUtc = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (str: string) =>
    str
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NYTO//Local Productivity//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(task.id)}@nyto.local`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(dtStart)}`,
    `DTEND:${toIcsUtc(dtEnd)}`,
    `SUMMARY:${escapeIcs(task.title)}`,
    `DESCRIPTION:${escapeIcs(task.description || 'Task reminder created in NYTO.')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(task.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nyto-reminder-${task.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'task'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export const PRIORITY_WEIGHTS = { High: 3, Medium: 2, Low: 1 };
export const DEFAULT_BUCKETS = ['Project', 'Firm Initiative', 'Personal'];

export const DEFAULT_PREFS = {
  enableReminders: true,
  reminderIntervalHours: 2,
  enableTimerChime: true,
  enableTaskChime: true,
  focusLength: 25,
  breakLength: 5,
  longBreakLength: 15,
  sessionsBeforeLong: 4,
  autoStart: false,
};

export const EMPTY_DATA = {
  tasks: [],
  completedTasks: [],
  buckets: DEFAULT_BUCKETS,
  preferences: DEFAULT_PREFS,
  focusLog: [],
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Local-time YYYY-MM-DD (never UTC, so "today" is correct late in the evening).
export const toISODate = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getTodayString = () => toISODate();

// Accepts ISO dates and legacy locale strings (e.g. "12/4/2026") saved by older versions.
export const normalizeDate = (value) => {
  if (!value || typeof value !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : toISODate(parsed);
};

// Oldest -> newest list of the last n local calendar days, ending today.
export const lastNDays = (n, today = new Date()) => {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    days.push(toISODate(d));
  }
  return days;
};

export const isOverdue = (dueDate, today = getTodayString()) => Boolean(dueDate) && dueDate < today;

export const formatTime = (secs) => {
  const mins = Math.floor(secs / 60);
  const remainder = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
};

export const formatDisplayDate = (dateString) => {
  if (!dateString) return 'No Date';
  const parts = dateString.split('-');
  if (parts.length !== 3) return dateString;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

// Fills in anything missing so older / partial saves never crash the UI.
export const normalizeData = (raw) => ({
  tasks: Array.isArray(raw?.tasks) ? raw.tasks : [],
  completedTasks: Array.isArray(raw?.completedTasks) ? raw.completedTasks : [],
  buckets: Array.isArray(raw?.buckets) && raw.buckets.length > 0 ? raw.buckets : DEFAULT_BUCKETS,
  preferences: { ...DEFAULT_PREFS, ...(raw?.preferences || {}) },
  focusLog: Array.isArray(raw?.focusLog) ? raw.focusLog : [],
});

// Moves the item with dragId so it sits where targetId currently is.
export const reorder = (list, dragId, targetId) => {
  if (dragId === targetId) return list;
  const from = list.findIndex((t) => t.id === dragId);
  const to = list.findIndex((t) => t.id === targetId);
  if (from < 0 || to < 0) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

export const getBucketStyle = (bucket) => {
  const clean = bucket?.toLowerCase() || '';
  if (clean === 'project') return 'bg-[#212433] text-[#aac7ff] border-[#30374d]';
  if (clean === 'firm initiative') return 'bg-[#332521] text-[#ffb4a2] border-[#4d3630]';
  if (clean === 'personal') return 'bg-[#2d332d] text-[#bacfbc] border-[#3b453b]';
  return 'bg-[#23242a] text-[#c4c6cf] border-[#43474e]';
};

export const getPriorityStyle = (priority) => {
  if (priority === 'High') return 'bg-[#3d1d1d] text-[#ffb4ab] border-[#601414]';
  if (priority === 'Medium') return 'bg-[#332a15] text-[#ffe082] border-[#4f4007]';
  return 'bg-[#1b252d] text-[#c2e7ff] border-[#223344]';
};

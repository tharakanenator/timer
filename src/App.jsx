import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { List, BarChart2 } from 'lucide-react';

import AuthGate from './components/AuthGate';
import TimerPanel from './components/TimerPanel';
import TaskPanel from './components/TaskPanel';
import StatsView from './components/StatsView';
import ProjectFooter from './components/ProjectFooter';
import { usePomodoro } from './hooks/usePomodoro';
import { useWorkspaceData, clearGuestData } from './hooks/useWorkspaceData';
import { authRequest, logoutRequest, saveData } from './api';
import {
  notificationPermission, playChime, requestNotificationPermission, sendNotification, unlockAudio,
} from './alerts';
import { formatTime, getTodayString, isOverdue, newId, reorder } from './utils';

const SESSION_USER_KEY = 'pomo_user_session';
const SESSION_TOKEN_KEY = 'pomo_token_session';
const GUEST_FLAG_KEY = 'pomo_guest_mode';
const ACTIVE_TASK_KEY = 'pomo_active_task';

const STATUS_TEXT = { saving: 'Saving…', saved: 'Saved', error: 'Not saved — check your connection' };

export default function App() {
  // --- Session ---
  const [username, setUsername] = useState(() => localStorage.getItem(SESSION_USER_KEY) || '');
  const [token, setToken] = useState(() => localStorage.getItem(SESSION_TOKEN_KEY) || '');
  const [isGuest, setIsGuest] = useState(() => localStorage.getItem(GUEST_FLAG_KEY) === 'true');
  const [showAuth, setShowAuth] = useState(false); // guest -> account upgrade screen
  const [authFeedback, setAuthFeedback] = useState('');

  const [activeTab, setActiveTab] = useState('tasks');
  const [activeId, setActiveId] = useState(() => localStorage.getItem(ACTIVE_TASK_KEY) || null);
  const [notifPermission, setNotifPermission] = useState(notificationPermission);

  const handleLogOut = useCallback((message = '') => {
    const oldToken = localStorage.getItem(SESSION_TOKEN_KEY);
    if (oldToken) logoutRequest(oldToken).catch(() => {}); // best effort: revoke server-side
    // Only the session keys are removed: guest data and timer state are kept.
    [SESSION_USER_KEY, SESSION_TOKEN_KEY, GUEST_FLAG_KEY].forEach((k) => localStorage.removeItem(k));
    setUsername('');
    setToken('');
    setIsGuest(false);
    setShowAuth(false);
    setActiveTab('tasks');
    setActiveId(null);
    setAuthFeedback(typeof message === 'string' ? message : '');
  }, []);

  const { data, updateData, hydrated, loadError, status, notice, dismissNotice, retry } = useWorkspaceData({
    token,
    isGuest,
    onAuthFail: () => handleLogOut('Your session expired. Please sign in again.'),
  });
  const { tasks, completedTasks, buckets, preferences: prefs, focusLog } = data;
  const activeTask = tasks.find((t) => t.id === activeId) || null;

  const setPref = (key, value) => updateData((d) => ({ preferences: { ...d.preferences, [key]: value } }));

  // Remember the pinned task across reloads
  useEffect(() => {
    if (activeId) localStorage.setItem(ACTIVE_TASK_KEY, activeId);
    else localStorage.removeItem(ACTIVE_TASK_KEY);
  }, [activeId]);

  // --- Timer ---
  const pomo = usePomodoro(prefs, (finishedMode, nextMode) => {
    if (prefs.enableTimerChime) playChime('timer-end');
    sendNotification(`⌛ ${finishedMode} interval completed!`, {
      body: finishedMode === 'Focus'
        ? `Great focus block. Time for a ${nextMode.toLowerCase()}.`
        : "Break's over. Let's get back to it.",
      requireInteraction: true,
      tag: 'pomo-timer-complete',
    });
    confetti({ particleCount: 80, spread: 60, colors: finishedMode === 'Focus' ? ['#aac7ff', '#bacfbc'] : ['#ffe082', '#ffb4a2'] });

    if (finishedMode === 'Focus') {
      updateData((d) => ({
        focusLog: [...d.focusLog, { date: getTodayString(), minutes: prefs.focusLength }].slice(-500),
        tasks: activeId
          ? d.tasks.map((t) => (t.id === activeId ? { ...t, focusMinutes: (t.focusMinutes || 0) + prefs.focusLength } : t))
          : d.tasks,
      }));
    }
  });

  const handleToggle = useCallback(() => {
    unlockAudio(); // user gesture: lets the end-of-timer chime play later
    if (!pomo.running && notificationPermission() === 'default') {
      requestNotificationPermission().then(setNotifPermission);
    }
    pomo.toggle();
  }, [pomo]);

  // Space = start / pause (ignored while typing or when a control has focus)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, select, textarea, button, a, [contenteditable="true"]')) return;
      e.preventDefault();
      handleToggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleToggle]);

  // Countdown in the tab title, visible while minimized
  useEffect(() => {
    document.title = pomo.running ? `${formatTime(pomo.timeLeft)} · ${pomo.mode}` : 'Pomodoro Timer';
  }, [pomo.running, pomo.timeLeft, pomo.mode]);

  // --- Pending-task reminders (interval no longer resets when tasks change) ---
  const tasksRef = useRef(tasks);
  useEffect(() => { tasksRef.current = tasks; });
  useEffect(() => {
    if (!hydrated || !prefs.enableReminders) return undefined;
    const id = setInterval(() => {
      const list = tasksRef.current;
      if (list.length === 0) return;
      const overdue = list.filter((t) => isOverdue(t.dueDate)).length;
      sendNotification('🎯 Task standup reminder', {
        body: `You have ${list.length} active task${list.length === 1 ? '' : 's'}${overdue ? `, ${overdue} overdue` : ''}. Keep up the momentum!`,
        tag: 'pomo-task-reminder',
      });
    }, prefs.reminderIntervalHours * 60 * 60 * 1000);
    return () => clearInterval(id);
  }, [hydrated, prefs.enableReminders, prefs.reminderIntervalHours]);

  // --- Auth ---
  const lockSession = (user, sessionToken) => {
    localStorage.removeItem(GUEST_FLAG_KEY);
    localStorage.setItem(SESSION_USER_KEY, user);
    localStorage.setItem(SESSION_TOKEN_KEY, sessionToken);
    setIsGuest(false);
    setShowAuth(false);
    setAuthFeedback('');
    setUsername(user);
    setToken(sessionToken);
  };

  const handleAuthSubmit = async ({ username: user, password, isSignUp }) => {
    setAuthFeedback('');
    try {
      const res = await authRequest(isSignUp ? 'signup' : 'login', user, password);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthFeedback(body.error || 'Authentication denied.');
        return;
      }
      // A guest creating an account brings their local data with them.
      if (isSignUp && isGuest) {
        const migrated = await saveData(body.token, { ...data, baseVersion: 0 }).catch(() => null);
        if (migrated?.ok) clearGuestData();
      }
      lockSession(body.username || user, body.token);
    } catch {
      setAuthFeedback('Network connection failure.');
    }
  };

  const handleGuestLogin = () => {
    localStorage.setItem(GUEST_FLAG_KEY, 'true');
    setIsGuest(true);
    setShowAuth(false);
    setAuthFeedback('');
  };

  // --- Task mutations ---
  const handleAddTask = (task) =>
    updateData((d) => ({ tasks: [...d.tasks, { id: newId(), focusMinutes: 0, ...task }] }));

  const handleEditTask = (id, patch) =>
    updateData((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const handleDeleteTask = (id) => {
    const target = tasks.find((t) => t.id === id);
    if (!target || !window.confirm(`Delete "${target.text}"?`)) return;
    updateData((d) => ({ tasks: d.tasks.filter((t) => t.id !== id) }));
  };

  const handleCompleteTask = (id) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    if (prefs.enableTaskChime) playChime('task-complete');
    confetti({ particleCount: 60, spread: 50, colors: ['#aac7ff', '#bacfbc'] });
    updateData((d) => ({
      tasks: d.tasks.filter((t) => t.id !== id),
      completedTasks: [...d.completedTasks, { ...target, completedAt: getTodayString() }],
    }));
  };

  const handleRestoreTask = (index) => {
    const item = completedTasks[index];
    if (!item) return;
    const { completedAt, ...rest } = item; // eslint-disable-line no-unused-vars
    updateData((d) => ({
      completedTasks: d.completedTasks.filter((_, i) => i !== index),
      tasks: [...d.tasks, { ...rest, id: rest.id || newId() }],
    }));
  };

  const handleSelectTask = (id) => setActiveId((current) => (current === id ? null : id));

  const handleAddBucket = (name) => {
    const clean = name.trim();
    if (!clean || buckets.includes(clean) || buckets.length >= 50) return;
    updateData((d) => ({ buckets: [...d.buckets, clean] }));
  };

  const handleRemoveBucket = (target) => {
    if (buckets.length <= 1) return;
    updateData((d) => {
      const next = d.buckets.filter((b) => b !== target);
      return { buckets: next, tasks: d.tasks.map((t) => (t.bucket === target ? { ...t, bucket: next[0] } : t)) };
    });
  };

  const handleClearHistory = () => {
    if (!window.confirm('Clear all completed tasks? This cannot be undone.')) return;
    updateData(() => ({ completedTasks: [] }));
  };

  // --- Views ---
  if (showAuth && isGuest) {
    return (
      <AuthGate upgrading onSubmit={handleAuthSubmit} onBack={() => setShowAuth(false)} feedback={authFeedback} />
    );
  }
  if (!isGuest && !token) {
    return <AuthGate onSubmit={handleAuthSubmit} onGuest={handleGuestLogin} feedback={authFeedback} />;
  }
  if (!hydrated) {
    if (loadError) {
      return <AuthGate onSubmit={handleAuthSubmit} onGuest={handleGuestLogin} onRetry={retry} feedback={loadError} />;
    }
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center text-xs text-neutral-400">Loading your workspace…</div>
    );
  }

  const tabClass = (tab) =>
    `tap px-4 py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all ${activeTab === tab ? 'bg-[#25232a] text-[#aac7ff]' : 'text-neutral-400 hover:text-white'}`;

  return (
    <div className="min-h-screen bg-[#121212] text-[#e3e3e3] flex flex-col items-center py-6 sm:py-8 px-3 sm:px-4 w-full">
      <div className="w-full max-w-5xl flex flex-wrap justify-between items-center gap-3 mb-6 px-2">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 bg-[#bacfbc] rounded-full" />
          <span className="text-xs text-[#919191]">
            Logged in as: <strong className="text-[#e3e3e3]">{isGuest ? 'Guest' : username}</strong>
          </span>
          {status !== 'idle' && (
            <span role="status" className={`text-[11px] ${status === 'error' ? 'text-[#ffb4a2]' : 'text-neutral-400'}`}>
              · {isGuest && status === 'saved' ? 'Saved locally' : STATUS_TEXT[status]}
              {status === 'error' && (
                <button onClick={retry} className="ml-1.5 underline underline-offset-2">Retry</button>
              )}
            </span>
          )}
        </div>

        <div className="flex bg-[#1c1b1f] border border-[#2d2b30] rounded-xl p-1 text-xs">
          <button onClick={() => setActiveTab('tasks')} aria-pressed={activeTab === 'tasks'} className={tabClass('tasks')}>
            <List className="h-3.5 w-3.5" aria-hidden="true" /> Workspace
          </button>
          <button onClick={() => setActiveTab('statistics')} aria-pressed={activeTab === 'statistics'} className={tabClass('statistics')}>
            <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" /> Statistics
          </button>
        </div>

        <div className="flex gap-2">
          {isGuest && (
            <button onClick={() => setShowAuth(true)} className="tap px-3 py-1.5 bg-[#212433] border border-[#30374d] text-[#aac7ff] hover:bg-[#2a3047] rounded-xl text-[11px] font-medium transition-colors">
              Sign up to sync
            </button>
          )}
          <button onClick={() => handleLogOut()} className="tap px-3 py-1.5 bg-[#25232a] border border-[#49454f] text-[#919191] hover:text-[#ffb4a2] rounded-xl text-[11px] font-medium transition-colors">
            Sign Out
          </button>
        </div>
      </div>

      {notice && (
        <div role="alert" className="w-full max-w-5xl mb-4 px-4 py-2.5 bg-[#332a15] border border-[#4f4007] text-[#ffe082] rounded-xl text-[11px] flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button onClick={dismissNotice} aria-label="Dismiss" className="font-bold">×</button>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
          <TimerPanel
            pomo={pomo} prefs={prefs} setPref={setPref} activeTask={activeTask}
            onToggle={handleToggle} notifPermission={notifPermission}
            onEnableNotifications={() => requestNotificationPermission().then(setNotifPermission)}
          />
          <TaskPanel
            tasks={tasks} completedTasks={completedTasks} buckets={buckets} activeId={activeId}
            onSelect={handleSelectTask} onComplete={handleCompleteTask} onRestore={handleRestoreTask}
            onDelete={handleDeleteTask} onEdit={handleEditTask} onAdd={handleAddTask}
            onReorder={(dragId, targetId) => updateData((d) => ({ tasks: reorder(d.tasks, dragId, targetId) }))}
            onAddBucket={handleAddBucket} onRemoveBucket={handleRemoveBucket} onClearHistory={handleClearHistory}
          />
        </div>
      )}

      {activeTab === 'statistics' && <StatsView completedTasks={completedTasks} buckets={buckets} focusLog={focusLog} />}

      <ProjectFooter />
    </div>
  );
}

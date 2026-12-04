import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  Plus, Settings, User, Lock, ArrowRight, EyeOff, 
  Trash2, CheckCircle, ShieldAlert, BarChart2, List, Play, Pause, RotateCcw, Sliders, Target, Calendar, Bell, BellOff, Volume2, VolumeX
} from 'lucide-react';

// Subtle Personal Branding Link Component
const ProjectFooter = () => {
  return (
    <footer className="w-full py-6 mt-auto text-center border-t border-neutral-800/40">
      <p className="text-xs tracking-wide text-neutral-500 font-light select-none">
        A project by{" "}
        <a 
          href="https://kuttiyil.net" 
          target="_blank" 
          rel="noopener noreferrer"
          className="font-medium text-neutral-400 hover:text-[#aac7ff] transition-colors duration-200 underline underline-offset-4 decoration-neutral-700 hover:decoration-[#aac7ff]/50"
        >
          Thomas Kuttiyil Oommen
        </a>
      </p>
    </footer>
  );
};

const PRIORITY_WEIGHTS = { High: 3, Medium: 2, Low: 1 };

const getTodayString = () => {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  const localToday = new Date(today.getTime() - (offset * 60 * 1000));
  return localToday.toISOString().split('T')[0];
};

export default function App() {
  // --- Configurable Pomodoro Timer States ---
  const [focusLength, setFocusLength] = useState(25); 
  const [breakLength, setBreakLength] = useState(5);  
  const [timerMode, setTimerMode] = useState('Focus'); 
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [showTimerConfig, setShowTimerConfig] = useState(false);
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;
  const audioCtxRef = useRef(null);

  // --- Persistent Preferences & Alert States ---
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [enableReminders, setEnableReminders] = useState(true);
  const [reminderIntervalHours, setReminderIntervalHours] = useState(2);
  const [enableTimerChime, setEnableTimerChime] = useState(true);
  const [enableTaskChime, setEnableTaskChime] = useState(true);
  const reminderTimerRef = useRef(null);

  // --- Focus Target State ---
  const [activeFocusTask, setActiveFocusTask] = useState(null);

  // --- Authentication & Session States ---
  const [username, setUsername] = useState(() => localStorage.getItem('pomo_user_session') || '');
  const [passcode, setPasscode] = useState(() => localStorage.getItem('pomo_token_session') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState(() => JSON.parse(localStorage.getItem('pomo_guest_mode') || 'false'));
  
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [inputUser, setInputUser] = useState('');
  const [inputPass, setInputPass] = useState('');
  const [authFeedback, setAuthFeedback] = useState('');

  // --- Active Workspace Core Decks ---
  const [tasks, setTasks] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [buckets, setBuckets] = useState(['Project', 'Firm Initiative', 'Personal']);
  const [showBucketSettings, setShowBucketSettings] = useState(false);
  const [newBucketName, setNewBucketName] = useState('');

  // --- Task Input Form States ---
  const [taskText, setTaskText] = useState('');
  const [taskBucket, setTaskBucket] = useState('Project');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDueDate, setTaskDueDate] = useState(getTodayString());

  // --- Navigation & Filter States ---
  const [activeTab, setActiveTab] = useState('tasks');
  const [sortBy, setSortBy] = useState('priority');
  const [statsCategoryFilter, setStatsCategoryFilter] = useState('All');

  // --- Web Notification System Request ---
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        setNotificationsEnabled(true);
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') setNotificationsEnabled(true);
        });
      }
    }
  }, []);

  // --- Synthesized Native Audio Engine ---
  const playAudioChime = (type) => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      // Reuse one context (unlocked by the Start click) so the end chime can
      // play even when the tab is in the background.
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      if (type === 'timer-end' && enableTimerChime) {
        // High to Low elegant desk chime
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.setValueAtTime(440.00, now + 0.15); // A4
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'task-complete' && enableTaskChime) {
        // Crisp, upward success ding
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    } catch (e) {
      console.error("Audio Synthesis AudioContext pipeline blocked:", e);
    }
  };

  const sendDesktopNotification = (title, options) => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, options);
      } catch (e) {
        console.error("Desktop alert dispatcher exception:", e);
      }
    }
  };

  // --- Customizable Pending Reminders Lifecycle Thread ---
  useEffect(() => {
    if (reminderTimerRef.current) clearInterval(reminderTimerRef.current);

    if (enableReminders && tasks.length > 0) {
      const msInterval = reminderIntervalHours * 60 * 60 * 1000;
      
      reminderTimerRef.current = setInterval(() => {
        if (tasks.length > 0) {
          sendDesktopNotification("🎯 Task Standup Reminder", {
            body: `You currently have ${tasks.length} active objectives waiting in your stream. Keep up the velocity!`,
            icon: "/favicon.ico",
            tag: "pomo-task-reminder"
          });
        }
      }, msInterval);
    }

    return () => { if (reminderTimerRef.current) clearInterval(reminderTimerRef.current); };
  }, [enableReminders, reminderIntervalHours, tasks.length]);

  // --- Sync Timer Length Display when Config Changes ---
  useEffect(() => {
    if (!isTimerRunning) {
      setTimeLeft(timerMode === 'Focus' ? focusLength * 60 : breakLength * 60);
    }
  }, [focusLength, breakLength, timerMode]);

  // --- Timer Tick Controller ---
  // Uses an absolute end timestamp (not tick counting) so throttled/suspended
  // background tabs still show the correct time, and a Web Worker as the
  // heartbeat because worker timers are not throttled when the tab is hidden.
  useEffect(() => {
    if (!isTimerRunning) return;

    const endTime = Date.now() + timeLeftRef.current * 1000;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      setIsTimerRunning(false);

      const finishedMode = timerMode;
      const nextMode = timerMode === 'Focus' ? 'Break' : 'Focus';

      playAudioChime('timer-end');
      sendDesktopNotification(`⌛ ${finishedMode} Interval Completed!`, {
        body: finishedMode === 'Focus'
          ? "Excellent focus block. Time to step back, stretch, and unlock your break."
          : "Break interval expired. Standup complete, let's step back into the core sprint.",
        requireInteraction: true,
        tag: "pomo-timer-complete"
      });

      if (typeof confetti === 'function') {
        confetti({ particleCount: 80, spread: 60, colors: finishedMode === 'Focus' ? ['#aac7ff', '#bacfbc'] : ['#ffe082', '#ffb4a2'] });
      }

      setTimerMode(nextMode);
      setTimeLeft(nextMode === 'Focus' ? focusLength * 60 : breakLength * 60);
    };

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
      if (remaining <= 0) finish();
      else setTimeLeft(remaining);
    };

    let worker = null;
    let fallback = null;
    try {
      const src = 'setInterval(function(){postMessage(0)},500)';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = tick;
    } catch (e) {
      fallback = setInterval(tick, 500);
    }

    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);

    return () => {
      if (worker) worker.terminate();
      if (fallback) clearInterval(fallback);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [isTimerRunning, timerMode, focusLength, breakLength, enableTimerChime]);

  // Show the countdown in the tab title so it's visible while minimized
  useEffect(() => {
    document.title = isTimerRunning ? `${formatTime(timeLeft)} · ${timerMode}` : 'Pomodoro Timer';
  }, [timeLeft, isTimerRunning, timerMode]);

  // Data Hydration Orchestrator
  useEffect(() => {
    if (isGuestMode) {
      setTasks(JSON.parse(localStorage.getItem('pomo_guest_tasks') || '[]'));
      setCompletedTasks(JSON.parse(localStorage.getItem('pomo_guest_completed') || '[]'));
      setBuckets(JSON.parse(localStorage.getItem('pomo_guest_buckets') || '["Project", "Firm Initiative", "Personal"]'));
      
      // Hydrate custom preferences from localStorage
      setEnableReminders(JSON.parse(localStorage.getItem('pomo_pref_reminders') ?? 'true'));
      setReminderIntervalHours(JSON.parse(localStorage.getItem('pomo_pref_reminder_hours') ?? '2'));
      setEnableTimerChime(JSON.parse(localStorage.getItem('pomo_pref_timer_chime') ?? 'true'));
      setEnableTaskChime(JSON.parse(localStorage.getItem('pomo_pref_task_chime') ?? 'true'));
      
      setIsAuthenticated(true);
      return;
    }

    if (!username || !passcode) return;
    async function hydrateProfile() {
      try {
        const res = await fetch('/api/sync', {
          headers: { 'x-app-user': username, 'x-app-passcode': passcode }
        });
        if (res.status === 200) {
          const data = await res.json();
          if (data.tasks) setTasks(data.tasks);
          if (data.completedTasks) setCompletedTasks(data.completedTasks);
          if (data.buckets) setBuckets(data.buckets);
          
          // Hydrate profile custom notification controls if sent by DB
          if (data.preferences) {
            if (data.preferences.enableReminders !== undefined) setEnableReminders(data.preferences.enableReminders);
            if (data.preferences.reminderIntervalHours !== undefined) setReminderIntervalHours(data.preferences.reminderIntervalHours);
            if (data.preferences.enableTimerChime !== undefined) setEnableTimerChime(data.preferences.enableTimerChime);
            if (data.preferences.enableTaskChime !== undefined) setEnableTaskChime(data.preferences.enableTaskChime);
          }
          setIsAuthenticated(true);
        } else {
          handleLogOut();
        }
      } catch (e) {
        console.error("Hydration processing failure:", e);
      }
    }
    hydrateProfile();
  }, [username, passcode, isGuestMode]);

  const syncToStorage = async (updatedTasks, updatedCompleted, updatedBuckets, updatedPrefs = null) => {
    const currentBuckets = updatedBuckets || buckets;
    
    // Construct real-time configuration values package
    const preferencesPayload = updatedPrefs || {
      enableReminders,
      reminderIntervalHours,
      enableTimerChime,
      enableTaskChime
    };

    if (isGuestMode) {
      localStorage.setItem('pomo_guest_tasks', JSON.stringify(updatedTasks));
      localStorage.setItem('pomo_guest_completed', JSON.stringify(updatedCompleted));
      localStorage.setItem('pomo_guest_buckets', JSON.stringify(currentBuckets));
      
      // Commit specific local preference flags
      localStorage.setItem('pomo_pref_reminders', JSON.stringify(preferencesPayload.enableReminders));
      localStorage.setItem('pomo_pref_reminder_hours', JSON.stringify(preferencesPayload.reminderIntervalHours));
      localStorage.setItem('pomo_pref_timer_chime', JSON.stringify(preferencesPayload.enableTimerChime));
      localStorage.setItem('pomo_pref_task_chime', JSON.stringify(preferencesPayload.enableTaskChime));
    } else {
      if (!username || !passcode) return;
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-app-user': username,
            'x-app-passcode': passcode
          },
          body: JSON.stringify({ 
            tasks: updatedTasks, 
            completedTasks: updatedCompleted, 
            buckets: currentBuckets,
            preferences: preferencesPayload
          })
        });
      } catch (e) {
        console.error("Cloud database syncing exception:", e);
      }
    }
  };

  // Helper trigger to save state variations safely when standalone toggles change
  const handlePreferenceChange = (key, value) => {
    const nextPrefs = {
      enableReminders,
      reminderIntervalHours,
      enableTimerChime,
      enableTaskChime,
      [key]: value
    };
    syncToStorage(tasks, completedTasks, buckets, nextPrefs);
  };

  // --- Authentication Handshaking ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthFeedback('');
    if (!inputUser.trim() || !inputPass.trim()) return;

    const actionType = isSignUpMode ? 'signup' : 'login';
    
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-action': actionType },
        body: JSON.stringify({ username: inputUser.trim().toLowerCase(), password: inputPass.trim() })
      });
      const data = await res.json();

      if (res.status === 200) {
        if (isSignUpMode) {
          if (isGuestMode) {
            await fetch('/api/sync', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                'x-app-user': inputUser.trim().toLowerCase(),
                'x-app-passcode': inputPass.trim()
              },
              body: JSON.stringify({ tasks, completedTasks, buckets })
            });
            clearGuestCache();
          }
          setAuthFeedback('Account created! Initializing session...');
          setIsSignUpMode(false);
          executeSessionLock(inputUser.trim().toLowerCase(), inputPass.trim());
        } else {
          executeSessionLock(inputUser.trim().toLowerCase(), inputPass.trim());
        }
      } else {
        setAuthFeedback(data.error || 'Authentication denied.');
      }
    } catch (err) {
      setAuthFeedback('Network connection failure.');
    }
  };

  const executeSessionLock = (user, token) => {
    localStorage.removeItem('pomo_guest_mode');
    setIsGuestMode(false);
    localStorage.setItem('pomo_user_session', user);
    localStorage.setItem('pomo_token_session', token);
    setUsername(user);
    setPasscode(token);
  };

  const handleGuestLogin = () => {
    localStorage.setItem('pomo_guest_mode', 'true');
    setIsGuestMode(true);
  };

  const clearGuestCache = () => {
    localStorage.removeItem('pomo_guest_tasks');
    localStorage.removeItem('pomo_guest_completed');
    localStorage.removeItem('pomo_guest_buckets');
    localStorage.removeItem('pomo_guest_mode');
    localStorage.removeItem('pomo_pref_reminders');
    localStorage.removeItem('pomo_pref_reminder_hours');
    localStorage.removeItem('pomo_pref_timer_chime');
    localStorage.removeItem('pomo_pref_task_chime');
  };

  const handleLogOut = () => {
    localStorage.clear();
    setUsername('');
    setPasscode('');
    setIsGuestMode(false);
    setIsAuthenticated(false);
    setTasks([]);
    setCompletedTasks([]);
    setBuckets(['Project', 'Firm Initiative', 'Personal']);
    setActiveTab('tasks');
    setIsTimerRunning(false);
    setTimerMode('Focus');
    setTimeLeft(25 * 60);
    setActiveFocusTask(null);
  };

  // --- Task Mutations ---
  const handleAddTask = (e) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    
    const updated = [
      ...tasks, 
      { 
        id: Date.now().toString(), 
        text: taskText.trim(), 
        bucket: taskBucket, 
        priority: taskPriority,
        dueDate: taskDueDate || getTodayString() 
      }
    ];
    setTasks(updated);
    setTaskText('');
    setTaskDueDate(getTodayString()); 
    syncToStorage(updated, completedTasks, buckets);
  };

  const handleCompleteTask = (id) => {
    const target = tasks.find(t => t.id === id);
    if (!target) return;

    if (activeFocusTask && activeFocusTask.id === id) {
      setActiveFocusTask(null);
    }

    const updatedTasks = tasks.filter(t => t.id !== id);
    const updatedCompleted = [...completedTasks, { ...target, completedAt: new Date().toLocaleDateString() }];
    setTasks(updatedTasks);
    setCompletedTasks(updatedCompleted);
    
    // Fire completion metrics audio chime alongside graphics
    playAudioChime('task-complete');
    if (typeof confetti === 'function') confetti({ particleCount: 60, spread: 50, colors: ['#aac7ff', '#bacfbc'] });
    
    syncToStorage(updatedTasks, updatedCompleted, buckets);
  };

  const handleSelectFocusTask = (task) => {
    if (activeFocusTask && activeFocusTask.id === task.id) {
      setActiveFocusTask(null); 
    } else {
      setActiveFocusTask(task);
    }
  };

  const handleAddBucket = () => {
    if (!newBucketName.trim() || buckets.includes(newBucketName.trim())) return;
    const nextBuckets = [...buckets, newBucketName.trim()];
    setBuckets(nextBuckets);
    setNewBucketName('');
    syncToStorage(tasks, completedTasks, nextBuckets);
  };

  const handleRemoveBucket = (targetBucket) => {
    const nextBuckets = buckets.filter(b => b !== targetBucket);
    setBuckets(nextBuckets);
    if (taskBucket === targetBucket && nextBuckets.length > 0) {
      setTaskBucket(nextBuckets[0]);
    }
    syncToStorage(tasks, completedTasks, nextBuckets);
  };

  const handleClearHistory = () => {
    setCompletedTasks([]);
    syncToStorage(tasks, [], buckets);
  };

  const getSortedTasks = () => {
    return [...tasks].sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_WEIGHTS[b.priority] || 2) - (PRIORITY_WEIGHTS[a.priority] || 2);
      }
      if (sortBy === 'dueDate') {
        const dateA = new Date(a.dueDate || '9999-12-31');
        const dateB = new Date(b.dueDate || '9999-12-31');
        return dateA - dateB;
      }
      return 0;
    });
  };

  // --- Statistics Computing Engine ---
  const generateDailyStatsData = () => {
    const filteredCompletions = statsCategoryFilter === 'All' 
      ? completedTasks 
      : completedTasks.filter(t => t.bucket === statsCategoryFilter);

    const dayGroups = {};
    filteredCompletions.forEach(task => {
      const dateKey = task.completedAt || 'Unknown';
      if (!dayGroups[dateKey]) {
        dayGroups[dateKey] = { High: 0, Medium: 0, Low: 0, total: 0 };
      }
      const p = task.priority || 'Medium';
      if (dayGroups[dateKey][p] !== undefined) {
        dayGroups[dateKey][p] += 1;
      }
      dayGroups[dateKey].total += 1;
    });

    const sortedDays = Object.keys(dayGroups).sort((a, b) => new Date(a) - new Date(b));
    const last7Days = sortedDays.slice(-7);

    let maxTotal = 0;
    const chartData = last7Days.map(day => {
      const metrics = dayGroups[day];
      if (metrics.total > maxTotal) maxTotal = metrics.total;
      return { date: day, ...metrics };
    });

    return { chartData, maxTotal };
  };

  const getLifetimePriorityStats = () => {
    const counts = { High: 0, Medium: 0, Low: 0 };
    completedTasks.forEach(t => {
      const p = t.priority || 'Medium';
      if (counts[p] !== undefined) counts[p]++;
    });
    return counts;
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
  };

  const formatDisplayDate = (dateString) => {
    if (!dateString) return 'No Date';
    try {
      const parts = dateString.split('-');
      if (parts.length !== 3) return dateString;
      const date = new Date(parts[0], parts[1] - 1, parts[2]);
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return dateString;
    }
  };

  const getBucketStyle = (bucket) => {
    const clean = bucket?.toLowerCase() || '';
    if (clean === 'project') return 'bg-[#212433] text-[#aac7ff] border-[#30374d]';
    if (clean === 'firm initiative') return 'bg-[#332521] text-[#ffb4a2] border-[#4d3630]';
    if (clean === 'personal') return 'bg-[#2d332d] text-[#bacfbc] border-[#3b453b]';
    return 'bg-[#23242a] text-[#c4c6cf] border-[#43474e]';
  };

  const getPriorityStyle = (priority) => {
    if (priority === 'High') return 'bg-[#3d1d1d] text-[#ffb4ab] border-[#601414]';
    if (priority === 'Medium') return 'bg-[#332a15] text-[#ffe082] border-[#4f4007]';
    return 'bg-[#1b252d] text-[#c2e7ff] border-[#223344]';
  };

  const { chartData, maxTotal } = generateDailyStatsData();
  const lifetimePriorities = getLifetimePriorityStats();

  // --- INTERFACE VIEW A: GATEWAY SIGN-IN ---
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#121212] flex flex-col items-center justify-between p-4">
        <div className="flex-grow" />
        <div className="w-full max-w-sm bg-[#1c1b1f] border border-[#2d2b30] rounded-[28px] p-6 shadow-xl space-y-5">
          <div className="text-center">
            <span className="text-[10px] font-bold tracking-widest text-[#aac7ff] uppercase">Task Manager v5</span>
            <h1 className="text-xl font-medium text-[#e3e3e3] mt-1">{isSignUpMode ? 'Create Account' : 'Sign In'}</h1>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div className="relative">
              <User className="absolute left-3 top-3 h-4 w-4 text-[#919191]" />
              <input type="text" placeholder="Username" value={inputUser} onChange={(e) => setInputUser(e.target.value)} className="w-full bg-[#121212] border border-[#49454f] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]" />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-[#919191]" />
              <input type="password" placeholder="Password" value={inputPass} onChange={(e) => setInputPass(e.target.value)} className="w-full bg-[#121212] border border-[#49454f] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]" />
            </div>

            {authFeedback && <div className="text-[11px] text-center text-[#ffb4a2] bg-[#2d1f1c] p-2 rounded-lg border border-[#4d2d26]">{authFeedback}</div>}

            <button type="submit" className="w-full py-2.5 bg-[#aac7ff] text-[#002f66] rounded-xl font-semibold text-xs tracking-wide hover:bg-[#b6c4ff] transition-all flex items-center justify-center gap-1.5">
              {isSignUpMode ? 'Register Account' : 'Unlock Dashboard'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-[#2d2b30]"></div>
            <span className="flex-shrink mx-3 text-[10px] text-[#79747e] font-medium uppercase tracking-wider">Or</span>
            <div className="flex-grow border-t border-[#2d2b30]"></div>
          </div>

          <div className="bg-[#19161d] border border-[#362f42] rounded-2xl p-3.5 space-y-2">
            <div className="flex gap-2 items-start">
              <EyeOff className="h-4 w-4 text-[#ffb4a2] mt-0.5 flex-shrink-0" />
              <p className="text-[11px] leading-relaxed text-[#c4c6cf]">
                <strong>Guest Mode:</strong> Work without an account. Data will be saved locally to this device and browser only.
              </p>
            </div>
            <button onClick={handleGuestLogin} className="w-full py-2 bg-[#25232a] border border-[#49454f] hover:border-[#aac7ff] text-[#e3e3e3] rounded-xl font-medium text-xs transition-colors">
              Continue as Guest
            </button>
          </div>
        </div>
        <div className="flex-grow" />
        <ProjectFooter />
      </div>
    );
  }

  // --- INTERFACE VIEW B: MAIN WORKSPACE ---
  return (
    <div className="min-h-screen bg-[#121212] text-[#e3e3e3] flex flex-col items-center py-8 px-4 w-full">
      
      {/* Session Header Status */}
      <div className="w-full max-w-5xl flex justify-between items-center mb-6 px-2">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 bg-[#bacfbc] rounded-full" />
          <span className="text-xs text-[#919191]">Logged in as: <strong className="text-[#e3e3e3]">{isGuestMode ? 'Guest' : username}</strong></span>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex bg-[#1c1b1f] border border-[#2d2b30] rounded-xl p-1 text-xs">
          <button 
            onClick={() => setActiveTab('tasks')} 
            className={`px-4 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-all ${activeTab === 'tasks' ? 'bg-[#25232a] text-[#aac7ff]' : 'text-neutral-400 hover:text-white'}`}
          >
            <List className="h-3.5 w-3.5" /> Workspace
          </button>
          <button 
            onClick={() => setActiveTab('statistics')} 
            className={`px-4 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-all ${activeTab === 'statistics' ? 'bg-[#25232a] text-[#aac7ff]' : 'text-neutral-400 hover:text-white'}`}
          >
            <BarChart2 className="h-3.5 w-3.5" /> Statistics
          </button>
        </div>

        <button onClick={handleLogOut} className="px-3 py-1.5 bg-[#25232a] border border-[#49454f] text-[#919191] hover:text-[#ffb4a2] rounded-xl text-[11px] font-medium transition-colors">
          Sign Out
        </button>
      </div>

      {/* TAB 1: CORE WORKSPACE */}
      {activeTab === 'tasks' && (
        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
          
          {/* LEFT PANEL: Pomodoro & Settings Framework */}
          <div className="md:col-span-2 bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-6 flex flex-col gap-5 shadow-lg h-full sticky top-8">
            <div className="flex items-center gap-2 border-b border-neutral-800/60 pb-3">
              <Plus className="h-4 w-4 text-[#aac7ff]" />
              <h2 className="text-xs font-semibold tracking-widest text-[#919191] uppercase">Time Box Deck</h2>
            </div>

            <div className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-5">
              
              {/* Counter Display */}
              <div className="space-y-1 select-none w-full">
                <h1 className={`text-6xl font-bold font-mono tracking-wider transition-all duration-300 ${timerMode === 'Focus' ? 'text-[#aac7ff]' : 'text-[#ffe082]'}`}>
                  {formatTime(timeLeft)}
                </h1>
                <div className="flex justify-center pt-1.5">
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-widest uppercase border ${timerMode === 'Focus' ? 'bg-[#212433] text-[#aac7ff] border-[#30374d]' : 'bg-[#332a15] text-[#ffe082] border-[#4f4007]'}`}>
                    {timerMode} Mode
                  </span>
                </div>
              </div>

              {/* Focus Target Slot */}
              <div className="w-full border-t border-b border-neutral-800/60 py-3.5 my-1 min-h-[72px] flex flex-col justify-center items-center">
                {activeFocusTask ? (
                  <div className="space-y-1 w-full px-2">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 flex items-center justify-center gap-1">
                      <Target className="h-3 w-3 text-[#ffb4a2]" /> Active Target Objective
                    </span>
                    <p className="text-xs text-[#e3e3e3] font-medium text-center line-clamp-2 break-words">
                      {activeFocusTask.text}
                    </p>
                    {activeFocusTask.dueDate && (
                      <span className="text-[9px] text-neutral-500 block text-center">
                        Due: {formatDisplayDate(activeFocusTask.dueDate)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-neutral-600 px-4 space-y-1">
                    <p className="text-xs italic">No focus anchor active</p>
                    <p className="text-[10px] text-neutral-500">Click a task card target on the right grid to pin it here.</p>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="flex items-center justify-center gap-2 w-full">
                <button 
                  onClick={() => setTimerMode(timerMode === 'Focus' ? 'Break' : 'Focus')}
                  className="px-3 py-2 bg-[#1c1b1f] border border-[#2d2b30] hover:border-neutral-500 text-neutral-400 hover:text-white rounded-xl text-[11px] font-medium transition-colors"
                >
                  Switch Mode
                </button>
                
                <button 
                  onClick={() => {
                    // Unlock audio on a user gesture so the end chime isn't blocked later
                    try {
                      const AC = window.AudioContext || window.webkitAudioContext;
                      if (AC) {
                        if (!audioCtxRef.current) audioCtxRef.current = new AC();
                        audioCtxRef.current.resume();
                      }
                    } catch (e) {}
                    setIsTimerRunning(!isTimerRunning);
                  }}
                  className={`px-4 py-2 rounded-xl text-[11px] font-medium transition-all flex items-center gap-1.5 ${isTimerRunning ? 'bg-[#3d1d1d] text-[#ffb4ab] border border-[#601414]' : 'bg-[#212433] text-[#aac7ff] border-[#30374d] hover:bg-[#2a3047]'}`}
                >
                  {isTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isTimerRunning ? 'Pause' : 'Start'}
                </button>

                <button 
                  onClick={() => { setIsTimerRunning(false); setTimeLeft(timerMode === 'Focus' ? focusLength * 60 : breakLength * 60); }}
                  className="p-2 bg-[#25232a] border border-[#49454f] text-neutral-400 hover:text-white rounded-xl transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <button 
                  onClick={() => setShowTimerConfig(!showTimerConfig)} 
                  className={`p-2 rounded-xl border transition-colors ${showTimerConfig ? 'bg-[#aac7ff] text-[#002f66] border-[#aac7ff]' : 'bg-[#25232a] border-[#49454f] text-neutral-400 hover:text-white'}`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Expanded Configurations Control Deck */}
              {showTimerConfig && (
                <div className="w-full p-4 bg-[#1c1b1f] border border-[#2d2b30] rounded-xl text-xs text-left space-y-4 animate-fade-in shadow-inner">
                  {/* Part A: Interval Length Configuration */}
                  <div>
                    <span className="text-[10px] font-bold text-[#aac7ff] tracking-wider block uppercase mb-2">Interval Durations</span>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-neutral-400 block text-[10px]">Focus Minutes:</label>
                        <input 
                          type="number" min="1" max="180" 
                          value={focusLength} 
                          onChange={(e) => setFocusLength(Math.max(1, parseInt(e.target.value) || 1))} 
                          className="w-full bg-[#121212] border border-[#49454f] rounded-lg px-2 py-1 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]" 
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400 block text-[10px]">Break Minutes:</label>
                        <input 
                          type="number" min="1" max="60" 
                          value={breakLength} 
                          onChange={(e) => setBreakLength(Math.max(1, parseInt(e.target.value) || 1))} 
                          className="w-full bg-[#121212] border border-[#49454f] rounded-lg px-2 py-1 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]" 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Part B: Audio & Alert Configuration Framework */}
                  <div className="border-t border-neutral-800/80 pt-3 space-y-3">
                    <span className="text-[10px] font-bold text-[#aac7ff] tracking-wider block uppercase flex items-center gap-1.5">
                      <Bell className="h-3 w-3" /> Alerts & Audio Preferences
                    </span>
                    
                    {/* 1. Systematic Chime Toggles */}
                    <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                      <div className="flex items-center justify-between">
                        <span className="text-neutral-300 text-[11px] flex items-center gap-1">
                          {enableTimerChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" /> : <VolumeX className="h-3 w-3 text-neutral-600" />} 
                          Timer End Chime
                        </span>
                        <input 
                          type="checkbox" checked={enableTimerChime} 
                          onChange={(e) => { setEnableTimerChime(e.target.checked); handlePreferenceChange('enableTimerChime', e.target.checked); }}
                          className="w-3.5 h-3.5 accent-[#aac7ff] cursor-pointer"
                        />
                      </div>
                      <div className="flex items-center justify-between border-t border-neutral-900 pt-2">
                        <span className="text-neutral-300 text-[11px] flex items-center gap-1">
                          {enableTaskChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" /> : <VolumeX className="h-3 w-3 text-neutral-600" />} 
                          Task Completed Chime
                        </span>
                        <input 
                          type="checkbox" checked={enableTaskChime} 
                          onChange={(e) => { setEnableTaskChime(e.target.checked); handlePreferenceChange('enableTaskChime', e.target.checked); }}
                          className="w-3.5 h-3.5 accent-[#aac7ff] cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* 2. Background Standup Reminders */}
                    <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                      <div className="flex items-center justify-between">
                        <span className="text-neutral-300 text-[11px] flex items-center gap-1">
                          {enableReminders ? <Bell className="h-3 w-3 text-[#ffe082]" /> : <BellOff className="h-3 w-3 text-neutral-600" />}
                          Pending Task Reminders
                        </span>
                        <input 
                          type="checkbox" checked={enableReminders} 
                          onChange={(e) => { setEnableReminders(e.target.checked); handlePreferenceChange('enableReminders', e.target.checked); }}
                          className="w-3.5 h-3.5 accent-[#aac7ff] cursor-pointer"
                        />
                      </div>
                      
                      {enableReminders && (
                        <div className="flex items-center gap-2 pt-1 border-t border-neutral-900 mt-1 animate-fade-in">
                          <label className="text-[10px] text-neutral-400 flex-1">Frequency Cycle:</label>
                          <div className="flex items-center gap-1.5 w-24">
                            <input 
                              type="number" min="1" max="24"
                              value={reminderIntervalHours}
                              onChange={(e) => { 
                                const val = Math.max(1, parseInt(e.target.value) || 1);
                                setReminderIntervalHours(val); 
                                handlePreferenceChange('reminderIntervalHours', val);
                              }}
                              className="w-full bg-[#1c1b1f] border border-[#49454f] rounded px-1.5 py-0.5 text-center text-xs focus:outline-none focus:border-[#aac7ff]"
                            />
                            <span className="text-[10px] text-neutral-500">hrs</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: TASKS WORKSPACE */}
          <div className="md:col-span-3 bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-6 flex flex-col gap-5 shadow-lg">
            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-xs font-semibold tracking-widest text-[#919191] uppercase">Active Tasks Deck</h2>
                  <div className="flex items-center bg-[#121212] border border-[#2d2b30] rounded-lg p-0.5 text-[10px] font-medium text-neutral-400">
                    <button 
                      onClick={() => setSortBy('priority')} 
                      className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 ${sortBy === 'priority' ? 'bg-[#25232a] text-[#aac7ff] font-semibold' : 'hover:text-white'}`}
                    >
                      <ShieldAlert className="h-2.5 w-2.5" /> Priority
                    </button>
                    <button 
                      onClick={() => setSortBy('dueDate')} 
                      className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 ${sortBy === 'dueDate' ? 'bg-[#25232a] text-[#aac7ff] font-semibold' : 'hover:text-white'}`}
                    >
                      <Calendar className="h-2.5 w-2.5" /> Calendar Order
                    </button>
                  </div>
                </div>

                <button 
                  onClick={() => setShowBucketSettings(!showBucketSettings)} 
                  className={`p-1.5 rounded-lg border transition-colors ${showBucketSettings ? 'bg-[#aac7ff] text-[#002f66] border-[#aac7ff]' : 'bg-[#25232a] border-[#49454f] text-[#919191] hover:text-[#e3e3e3]'}`}
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>

              {showBucketSettings && (
                <div className="mb-4 p-4 bg-[#121212] border border-[#2d2b30] rounded-2xl space-y-3">
                  <span className="text-[10px] font-semibold text-[#aac7ff] uppercase block tracking-wider">Manage Categories</span>
                  <div className="flex flex-wrap gap-1.5 py-0.5">
                    {buckets.map((b) => (
                      <div key={b} className="flex items-center gap-1 px-2.5 py-0.5 bg-[#1c1b1f] border border-[#2d2b30] rounded-full text-[10px]">
                        <span>{b}</span>
                        <button onClick={() => handleRemoveBucket(b)} className="text-[#ffb4a2] hover:text-[#ff8f73] font-bold ml-1.5">×</button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input type="text" placeholder="New category name..." value={newBucketName} onChange={(e) => setNewBucketName(e.target.value)} className="bg-[#1c1b1f] border border-[#49454f] rounded-xl px-3 py-1.5 text-xs text-[#e3e3e3] flex-1 focus:outline-none focus:border-[#aac7ff]" />
                    <button onClick={handleAddBucket} className="px-3 bg-[#aac7ff] text-[#002f66] rounded-xl font-medium text-xs hover:bg-[#b6c4ff]">Add</button>
                  </div>
                </div>
              )}

              {/* Active Task Stream Grid */}
              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                {getSortedTasks().map((task) => {
                  const isCurrentTarget = activeFocusTask && activeFocusTask.id === task.id;
                  return (
                    <div 
                      key={task.id} 
                      className={`p-3.5 bg-[#121212] border rounded-xl flex items-center justify-between gap-4 group transition-all duration-200 cursor-pointer ${isCurrentTarget ? 'border-[#aac7ff] bg-[#171a24]' : 'border-[#2d2b30] hover:border-[#43474e]'}`}
                      onClick={() => handleSelectFocusTask(task)}
                    >
                      <div className="flex flex-col min-w-0 flex-1 gap-2">
                        <span className="text-xs font-medium text-[#e3e3e3] break-words flex items-center gap-1.5">
                          {isCurrentTarget && <Target className="h-3 w-3 text-[#ffb4a2] flex-shrink-0 animate-pulse" />}
                          {task.text}
                        </span>
                        <div className="flex items-center flex-wrap gap-2 text-[9px] text-[#919191]">
                          <span className={`px-2 py-0.5 rounded-full border text-[8px] uppercase tracking-wide font-bold ${getPriorityStyle(task.priority)}`}>
                            {task.priority}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full border ${getBucketStyle(task.bucket)}`}>{task.bucket}</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-2.5 w-2.5 text-neutral-500" /> 
                            Due: <strong className="text-neutral-300">{formatDisplayDate(task.dueDate)}</strong>
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }} 
                        className="h-8 w-8 rounded-xl bg-[#25232a] border border-[#49454f] text-[#bacfbc] flex items-center justify-center hover:bg-[#bacfbc] hover:text-[#002f66] hover:border-[#bacfbc] transition-all flex-shrink-0 text-xs font-bold"
                      >
                        ✓
                      </button>
                    </div>
                  );
                })}
                {tasks.length === 0 && (
                  <div className="text-center py-8 border border-dashed border-[#2d2b30] rounded-xl bg-[#151418]">
                    <p className="text-xs text-[#79747e]">No active tasks. Use the entry deck below to add objectives.</p>
                  </div>
                )}
              </div>
            </div>

            {/* History Panel */}
            <div className="border-t border-neutral-800/60 pt-4">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold tracking-wider text-neutral-500 uppercase">Completed Tasks</span>
                  <span className="text-[9px] px-2 py-0.5 bg-[#2d332d] text-[#bacfbc] border border-[#3b453b] rounded-full font-bold">{completedTasks.length} total</span>
                </div>
                {completedTasks.length > 0 && (
                  <button onClick={handleClearHistory} className="text-[10px] text-neutral-500 hover:text-[#ffb4a2] transition-colors flex items-center gap-1 underline underline-offset-2">
                    <Trash2 className="h-3 w-3" /> Clear History
                  </button>
                )}
              </div>
              
              <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-1">
                {completedTasks.map((task, idx) => (
                  <div key={task.id || idx} className="p-2.5 bg-[#141416] border border-[#232225] rounded-xl flex items-center justify-between opacity-40 hover:opacity-80 transition-opacity">
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-xs text-neutral-400 line-through truncate">{task.text}</span>
                      <div className="flex items-center gap-1.5 text-[8px] text-neutral-600 mt-0.5">
                        <span className="uppercase tracking-wider font-semibold">{task.bucket}</span>
                        <span>•</span>
                        <span>Priority: {task.priority}</span>
                        <span>•</span>
                        <span>Due: {formatDisplayDate(task.dueDate)}</span>
                        <span>•</span>
                        <span>Completed: {task.completedAt || 'Recent'}</span>
                      </div>
                    </div>
                    <CheckCircle className="h-3.5 w-3.5 text-[#bacfbc] flex-shrink-0 ml-2" />
                  </div>
                ))}
                {completedTasks.length === 0 && (
                  <p className="text-[11px] text-neutral-600 text-center py-2 italic">Completed items will appear here.</p>
                )}
              </div>
            </div>

            {/* Addition Entry Form */}
            <form onSubmit={handleAddTask} className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-3.5 mt-1 space-y-3">
              <input 
                type="text" 
                placeholder="Add a new task..." 
                value={taskText} 
                onChange={(e) => setTaskText(e.target.value)} 
                className="w-full bg-[#1c1b1f] border border-[#49454f] rounded-xl px-3 py-2 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]" 
              />
              
              <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#919191] font-medium">Category:</span>
                    <select value={taskBucket} onChange={(e) => setTaskBucket(e.target.value)} className="bg-[#1c1b1f] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2 py-1 focus:outline-none focus:border-[#aac7ff] cursor-pointer">
                      {buckets.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#919191] font-medium">Priority:</span>
                    <select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)} className="bg-[#1c1b1f] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2 py-1 focus:outline-none focus:border-[#aac7ff] cursor-pointer">
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#919191] font-medium">Due Date:</span>
                    <input 
                      type="date" 
                      value={taskDueDate} 
                      onChange={(e) => setTaskDueDate(e.target.value)} 
                      className="bg-[#1c1b1f] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2 py-0.5 focus:outline-none focus:border-[#aac7ff] cursor-pointer text-center scheme-dark"
                    />
                  </div>
                </div>

                <button type="submit" className="px-4 py-1.5 bg-[#aac7ff] text-[#002f66] rounded-xl font-bold text-xs hover:bg-[#b6c4ff] transition-colors flex items-center gap-1 ml-auto">
                  <Plus className="h-3.5 w-3.5 stroke-[3]" /> Add Task
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* TAB 2: ANALYTICS PERFORMANCE METRICS */}
      {activeTab === 'statistics' && (
        <div className="w-full max-w-5xl bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-6 flex flex-col gap-6 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/60 pb-4">
            <div>
              <h2 className="text-base font-medium text-[#e3e3e3]">Metrics & Core Insights</h2>
              <p className="text-[11px] text-neutral-500 mt-0.5">Real-time breakdown of tasks processed across workstreams.</p>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#919191] font-medium">Filter Deck:</span>
              <select 
                value={statsCategoryFilter} 
                onChange={(e) => setStatsCategoryFilter(e.target.value)} 
                className="bg-[#121212] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#aac7ff] cursor-pointer"
              >
                <option value="All">All Categories</option>
                {buckets.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-[#121212] border border-[#2d2b30] p-3.5 rounded-xl text-center space-y-1">
              <span className="text-[9px] font-bold text-[#ffb4ab] uppercase tracking-wider block">High Priority</span>
              <p className="text-xl font-mono font-bold text-[#e3e3e3]">{lifetimePriorities.High}</p>
            </div>
            <div className="bg-[#121212] border border-[#2d2b30] p-3.5 rounded-xl text-center space-y-1">
              <span className="text-[9px] font-bold text-[#ffe082] uppercase tracking-wider block">Medium Priority</span>
              <p className="text-xl font-mono font-bold text-[#e3e3e3]">{lifetimePriorities.Medium}</p>
            </div>
            <div className="bg-[#121212] border border-[#2d2b30] p-3.5 rounded-xl text-center space-y-1">
              <span className="text-[9px] font-bold text-[#c2e7ff] uppercase tracking-wider block">Low Priority</span>
              <p className="text-xl font-mono font-bold text-[#e3e3e3]">{lifetimePriorities.Low}</p>
            </div>
          </div>

          {/* Productivity Velocity Chart */}
          <div className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-4 space-y-4">
            <span className="text-[10px] font-bold text-[#919191] uppercase tracking-wider block">Completion Engine Output (Last 7 Days)</span>
            
            <div className="h-40 flex items-end justify-between gap-2 pt-2 border-b border-neutral-800 px-2">
              {chartData.map((day, idx) => {
                const total = day.total || 0;
                const percentage = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
                
                return (
                  <div key={idx} className="flex flex-col items-center flex-1 group relative h-full justify-end">
                    <div className="absolute bottom-full mb-2 bg-[#1c1b1f] border border-[#49454f] rounded-lg p-2 text-[9px] text-[#e3e3e3] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 space-y-0.5 shadow-xl min-w-[75px] text-center">
                      <p className="font-bold border-b border-neutral-800 pb-0.5 mb-1">{day.date}</p>
                      <p className="text-[#ffb4ab]">High: {day.High}</p>
                      <p className="text-[#ffe082]">Med: {day.Medium}</p>
                      <p className="text-[#c2e7ff]">Low: {day.Low}</p>
                      <p className="font-bold text-[#aac7ff] pt-0.5 border-t border-neutral-800 mt-0.5">Total: {total}</p>
                    </div>

                    <div 
                      className="w-full rounded-t-md transition-all duration-500 bg-[#aac7ff]/20 group-hover:bg-[#aac7ff]/30 flex flex-col justify-end overflow-hidden"
                      style={{ height: `${Math.max(8, percentage)}%` }}
                    >
                      {day.High > 0 && <div className="bg-[#ffb4ab]/80 flex-1 min-h-[3px]" />}
                      {day.Medium > 0 && <div className="bg-[#ffe082]/80 flex-1 min-h-[3px]" />}
                      {day.Low > 0 && <div className="bg-[#c2e7ff]/80 flex-1 min-h-[3px]" />}
                    </div>
                    
                    <span className="text-[8px] text-neutral-500 mt-2 truncate max-w-[45px] font-mono">{day.date.split('/')[1] || day.date}</span>
                  </div>
                );
              })}

              {chartData.length === 0 && (
                <div className="w-full h-full flex items-center justify-center">
                  <p className="text-xs text-neutral-600 italic">No historical timeline markers available yet.</p>
                </div>
              )}
            </div>

            <div className="flex justify-center gap-4 text-[9px] text-neutral-500 pt-1">
              <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#ffb4ab] rounded-full" /> High</div>
              <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#ffe082] rounded-full" /> Medium</div>
              <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#c2e7ff] rounded-full" /> Low</div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Personal Branding Footer */}
      <ProjectFooter />
    </div>
  );
}
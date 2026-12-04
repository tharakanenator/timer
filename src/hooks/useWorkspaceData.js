import { useCallback, useEffect, useRef, useState } from 'react';
import { loadData, saveData } from '../api';
import { EMPTY_DATA, normalizeData } from '../utils';

const GUEST_KEY = 'pomo_guest_data';
const LEGACY_GUEST_KEYS = {
  tasks: 'pomo_guest_tasks',
  completedTasks: 'pomo_guest_completed',
  buckets: 'pomo_guest_buckets',
};
const LEGACY_PREF_KEYS = {
  enableReminders: 'pomo_pref_reminders',
  reminderIntervalHours: 'pomo_pref_reminder_hours',
  enableTimerChime: 'pomo_pref_timer_chime',
  enableTaskChime: 'pomo_pref_task_chime',
};

const readJSON = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
};

// Guest data lives in one key; older per-field keys are migrated on first read.
export function loadGuestData() {
  const current = readJSON(GUEST_KEY);
  if (current) return normalizeData(current);
  const preferences = {};
  Object.entries(LEGACY_PREF_KEYS).forEach(([pref, key]) => {
    const value = readJSON(key);
    if (value !== undefined) preferences[pref] = value;
  });
  return normalizeData({
    tasks: readJSON(LEGACY_GUEST_KEYS.tasks),
    completedTasks: readJSON(LEGACY_GUEST_KEYS.completedTasks),
    buckets: readJSON(LEGACY_GUEST_KEYS.buckets),
    preferences,
  });
}

export function clearGuestData() {
  [GUEST_KEY, ...Object.values(LEGACY_GUEST_KEYS), ...Object.values(LEGACY_PREF_KEYS)].forEach((k) =>
    localStorage.removeItem(k),
  );
}

/**
 * Owns the workspace document (tasks, history, categories, preferences, focus
 * log) and keeps it in sync with localStorage (guest) or the cloud (account).
 *
 * - updateData(fn): fn(prev) returns a partial patch; marks the data dirty so it gets saved.
 * - Saves are debounced, serialised, and version-checked; on a conflict the latest
 *   server copy is adopted and `notice` explains what happened.
 * - Failed saves keep the data dirty and retry when the connection returns.
 */
export function useWorkspaceData({ token, isGuest, onAuthFail }) {
  const [data, setData] = useState(EMPTY_DATA);
  const [hydrated, setHydrated] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | saved | error
  const [notice, setNotice] = useState('');

  const dataRef = useRef(data);
  const versionRef = useRef(0);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const flushRef = useRef(null);
  const authFailRef = useRef(onAuthFail);
  const credsRef = useRef({ token, isGuest });
  useEffect(() => {
    dataRef.current = data;
    authFailRef.current = onAuthFail;
    credsRef.current = { token, isGuest };
  });

  const adopt = useCallback((doc) => {
    versionRef.current = Number.isInteger(doc?.version) ? doc.version : 0;
    setData(normalizeData(doc));
  }, []);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (isGuest) {
      setData(loadGuestData());
      setLoadError('');
      setHydrated(true);
      return;
    }
    if (!token) return;
    try {
      const res = await loadData(token);
      if (res.status === 401) return authFailRef.current?.();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const doc = await res.json();
      if (silent && dirtyRef.current) return; // never clobber unsaved local edits
      if (silent && doc.version === versionRef.current) return;
      adopt(doc);
      setLoadError('');
      setHydrated(true);
    } catch (e) {
      console.error('Load failed:', e);
      if (!silent) setLoadError('Could not load your data. Check your connection and try again.');
    }
  }, [isGuest, token, adopt]);

  // Reset + load whenever identity changes (a deliberate state reset on sign-in / sign-out)
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    dirtyRef.current = false;
    versionRef.current = 0;
    setHydrated(false);
    setStatus('idle');
    setNotice('');
    if (!isGuest && !token) {
      setData(EMPTY_DATA);
      return;
    }
    load();
  }, [isGuest, token, load]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const flush = useCallback(async () => {
    const { token: tk, isGuest: guest } = credsRef.current;
    if (guest) {
      try {
        localStorage.setItem(GUEST_KEY, JSON.stringify(dataRef.current));
        dirtyRef.current = false;
        setStatus('saved');
      } catch {
        setStatus('error');
      }
      return;
    }
    if (!tk) return;
    if (savingRef.current) {
      pendingRef.current = true;
      return;
    }
    savingRef.current = true;
    dirtyRef.current = false;
    setStatus('saving');
    try {
      const res = await saveData(tk, { ...dataRef.current, baseVersion: versionRef.current });
      if (res.ok) {
        versionRef.current = (await res.json()).version;
        setStatus(dirtyRef.current ? 'saving' : 'saved');
      } else if (res.status === 409) {
        adopt((await res.json()).data);
        dirtyRef.current = false;
        setStatus('saved');
        setNotice('Another device changed your data, so the latest version was loaded. Re-apply your last edit if it is missing.');
      } else if (res.status === 401) {
        authFailRef.current?.();
      } else {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (e) {
      console.error('Save failed:', e);
      dirtyRef.current = true;
      setStatus('error');
    } finally {
      savingRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        flushRef.current?.();
      }
    }
  }, [adopt]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const updateData = useCallback((fn) => {
    dirtyRef.current = true;
    setData((prev) => ({ ...prev, ...fn(prev) }));
  }, []);

  // Debounced save after any local change
  useEffect(() => {
    if (!hydrated || !dirtyRef.current) return undefined;
    const delay = credsRef.current.isGuest ? 0 : 600;
    const timer = setTimeout(flush, delay);
    return () => clearTimeout(timer);
  }, [data, hydrated, flush]);

  // Flush right away when the tab is hidden; pick up other-device changes when it returns.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (dirtyRef.current) flush();
      } else if (!credsRef.current.isGuest && hydrated && !dirtyRef.current && !savingRef.current) {
        load({ silent: true });
      }
    };
    const onOnline = () => {
      if (dirtyRef.current) flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [flush, load, hydrated]);

  return {
    data,
    updateData,
    hydrated,
    loadError,
    status,
    notice,
    dismissNotice: () => setNotice(''),
    retry: () => (dirtyRef.current ? flush() : load()),
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'pomo_timer_state';

export const lengthFor = (mode, s) =>
  (mode === 'Focus' ? s.focusLength : mode === 'Long Break' ? s.longBreakLength : s.breakLength) * 60;

const nextModeAfter = (mode, focusCount, s) => {
  if (mode !== 'Focus') return 'Focus';
  return focusCount % s.sessionsBeforeLong === 0 ? 'Long Break' : 'Break';
};

// Restores the timer after a reload / app restart.
function loadInitial(settings) {
  const fresh = { mode: 'Focus', timeLeft: lengthFor('Focus', settings), running: false, focusCount: 0, endTime: null };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || !['Focus', 'Break', 'Long Break'].includes(saved.mode)) return fresh;
    const focusCount = Number.isInteger(saved.focusCount) ? saved.focusCount : 0;

    if (saved.running && saved.endTime) {
      const remaining = Math.ceil((saved.endTime - Date.now()) / 1000);
      if (remaining > 0) return { mode: saved.mode, timeLeft: remaining, running: true, focusCount, endTime: saved.endTime };
      // It finished while the app was closed: roll over to the next interval, paused.
      const count = saved.mode === 'Focus' ? focusCount + 1 : focusCount;
      const next = nextModeAfter(saved.mode, count, settings);
      return { mode: next, timeLeft: lengthFor(next, settings), running: false, focusCount: count, endTime: null };
    }
    const timeLeft = Number.isInteger(saved.timeLeft) && saved.timeLeft > 0 ? saved.timeLeft : lengthFor(saved.mode, settings);
    return { mode: saved.mode, timeLeft, running: false, focusCount, endTime: null };
  } catch {
    return fresh;
  }
}

/**
 * Pomodoro engine.
 *
 * The countdown is derived from an absolute end timestamp, not by counting
 * ticks, and is driven by a Web Worker (worker timers are not throttled in
 * background tabs), so it stays correct while the window is minimized.
 *
 * settings: { focusLength, breakLength, longBreakLength, sessionsBeforeLong, autoStart }
 * onComplete(finishedMode, nextMode) is called exactly once per finished interval.
 */
export function usePomodoro(settings, onComplete) {
  const [init] = useState(() => loadInitial(settings));
  const [mode, setMode] = useState(init.mode);
  const [timeLeft, setTimeLeft] = useState(init.timeLeft);
  const [running, setRunning] = useState(init.running);
  const [focusCount, setFocusCount] = useState(init.focusCount);

  const endTimeRef = useRef(init.endTime);
  const settingsRef = useRef(settings);
  const onCompleteRef = useRef(onComplete);
  const modeRef = useRef(mode);
  const focusCountRef = useRef(focusCount);
  const timeLeftRef = useRef(timeLeft);
  useEffect(() => {
    settingsRef.current = settings;
    onCompleteRef.current = onComplete;
    modeRef.current = mode;
    focusCountRef.current = focusCount;
    timeLeftRef.current = timeLeft;
  });

  const finish = useCallback(() => {
    if (endTimeRef.current == null) return; // already finished (guards duplicate ticks)
    const s = settingsRef.current;
    const finishedMode = modeRef.current;
    const count = finishedMode === 'Focus' ? focusCountRef.current + 1 : focusCountRef.current;
    const next = nextModeAfter(finishedMode, count, s);
    const nextLength = lengthFor(next, s);

    focusCountRef.current = count;
    modeRef.current = next;
    setFocusCount(count);
    setMode(next);
    setTimeLeft(nextLength);

    if (s.autoStart) {
      endTimeRef.current = Date.now() + nextLength * 1000; // keep running into the next interval
    } else {
      endTimeRef.current = null;
      setRunning(false);
    }
    onCompleteRef.current?.(finishedMode, next);
  }, []);

  // Heartbeat while running
  useEffect(() => {
    if (!running) return undefined;
    if (endTimeRef.current == null) endTimeRef.current = Date.now() + timeLeftRef.current * 1000;

    const tick = () => {
      if (endTimeRef.current == null) return;
      const remaining = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (remaining <= 0) finish();
      else setTimeLeft(remaining);
    };

    let worker = null;
    let fallback = null;
    try {
      const url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},500)'], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = tick;
    } catch {
      fallback = setInterval(tick, 500);
    }
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    tick();

    return () => {
      worker?.terminate();
      if (fallback) clearInterval(fallback);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [running, finish]);

  // Persist so a reload doesn't lose the timer
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mode, timeLeft, running, focusCount, endTime: running ? endTimeRef.current : null }),
      );
    } catch { /* storage unavailable */ }
  }, [mode, timeLeft, running, focusCount]);

  // Changing an interval length while idle updates the display
  const currentLength = lengthFor(mode, settings);
  const prevLengthRef = useRef(currentLength);
  useEffect(() => {
    if (prevLengthRef.current !== currentLength && !running) setTimeLeft(currentLength);
    prevLengthRef.current = currentLength;
  }, [currentLength, running]);

  const pause = useCallback(() => {
    if (endTimeRef.current != null) {
      setTimeLeft(Math.max(1, Math.ceil((endTimeRef.current - Date.now()) / 1000)));
    }
    endTimeRef.current = null;
    setRunning(false);
  }, []);

  const start = useCallback(() => {
    endTimeRef.current = Date.now() + timeLeftRef.current * 1000;
    setRunning(true);
  }, []);

  const toggle = useCallback(() => (running ? pause() : start()), [running, pause, start]);

  const switchMode = useCallback((nextMode) => {
    endTimeRef.current = null;
    setRunning(false);
    setMode(nextMode);
    setTimeLeft(lengthFor(nextMode, settingsRef.current));
  }, []);

  const reset = useCallback(() => {
    endTimeRef.current = null;
    setRunning(false);
    setTimeLeft(lengthFor(modeRef.current, settingsRef.current));
  }, []);

  return { mode, timeLeft, running, focusCount, toggle, reset, switchMode };
}

// Audio + desktop notification helpers. One shared AudioContext is created
// (and resumed) from a user gesture so the end-of-timer chime is still
// allowed to play when the tab is in the background.
let ctx = null;

export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {
    console.error('Audio unlock failed:', e);
  }
}

const TONES = {
  // High-to-low desk chime
  'timer-end': { type: 'triangle', notes: [[587.33, 0], [440.0, 0.15]], gain: 0.2, length: 0.4 },
  // Upward success ding
  'task-complete': { type: 'sine', notes: [[523.25, 0], [659.25, 0.08], [783.99, 0.16]], gain: 0.15, length: 0.35 },
};

export function playChime(kind) {
  try {
    unlockAudio();
    const tone = TONES[kind];
    if (!ctx || !tone) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = tone.type;
    tone.notes.forEach(([freq, offset]) => osc.frequency.setValueAtTime(freq, now + offset));
    gain.gain.setValueAtTime(tone.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + tone.length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + tone.length);
  } catch (e) {
    console.error('Audio playback failed:', e);
  }
}

export const notificationPermission = () =>
  typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

export async function requestNotificationPermission() {
  if (notificationPermission() !== 'default') return notificationPermission();
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationPermission();
  }
}

export function sendNotification(title, options = {}) {
  if (notificationPermission() !== 'granted') return;
  try {
    new Notification(title, { icon: '/icon-192.png', ...options });
  } catch (e) {
    console.error('Notification failed:', e);
  }
}

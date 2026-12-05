import { useState } from 'react';
import { Plus, Play, Pause, RotateCcw, Sliders, Target, Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import { clamp, formatDisplayDate, formatTime } from '../utils';
import { lengthFor } from '../hooks/usePomodoro';

const RING_RADIUS = 90;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const NumberField = ({ label, value, min, max, onChange }) => (
  <div className="space-y-1">
    <label className="text-neutral-400 block text-[11px]">{label}</label>
    <input
      type="number" min={min} max={max} value={value}
      onChange={(e) => onChange(clamp(parseInt(e.target.value, 10) || min, min, max))}
      className="w-full bg-[#121212] border border-[#49454f] rounded-lg px-2 py-1 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]"
    />
  </div>
);

const Toggle = ({ checked, onChange, label }) => (
  <input
    type="checkbox" checked={checked} aria-label={label}
    onChange={(e) => onChange(e.target.checked)}
    className="w-3.5 h-3.5 accent-[#aac7ff] cursor-pointer"
  />
);

export default function TimerPanel({ pomo, prefs, setPref, activeTask, onToggle, notifPermission, onEnableNotifications }) {
  const [showConfig, setShowConfig] = useState(false);
  const isFocus = pomo.mode === 'Focus';
  const cycle = prefs.sessionsBeforeLong;
  const doneInCycle = pomo.focusCount % cycle;
  const sessionLabel =
    pomo.mode === 'Focus' ? `Session ${doneInCycle + 1} of ${cycle}`
    : pomo.mode === 'Long Break' ? 'Cycle complete · long break'
    : doneInCycle > 0 ? `Session ${doneInCycle} of ${cycle} done` : 'Short break';
  const total = lengthFor(pomo.mode, prefs);
  const progress = total > 0 ? Math.min(1, Math.max(0, pomo.timeLeft / total)) : 0;

  return (
    <div className="md:col-span-2 bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-4 sm:p-6 flex flex-col gap-5 shadow-lg md:h-full md:sticky md:top-8">
      <div className="flex items-center gap-2 border-b border-neutral-800/60 pb-3">
        <Plus className="h-4 w-4 text-[#aac7ff]" aria-hidden="true" />
        <h2 className="text-xs font-semibold tracking-widest text-[#919191] uppercase">Time Box Deck</h2>
      </div>

      <div className={`border rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center text-center space-y-5 transition-colors duration-700 ${isFocus ? 'bg-[#10131f] border-[#252b45]' : 'bg-[#17140b] border-[#3a3216]'}`}>
        <div className="space-y-3 select-none w-full">
          {/* Progress ring: drains as the interval elapses */}
          <div className="relative mx-auto aspect-square w-full max-w-[14rem]">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="100" cy="100" r={RING_RADIUS} fill="none" strokeWidth="8" className={isFocus ? 'stroke-[#aac7ff]/10' : 'stroke-[#ffe082]/10'} />
              <circle
                cx="100" cy="100" r={RING_RADIUS} fill="none" strokeWidth="8" strokeLinecap="round"
                stroke={isFocus ? '#aac7ff' : '#ffe082'}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
                style={{ transition: pomo.running ? 'stroke-dashoffset 1s linear' : 'stroke-dashoffset 0.3s ease' }}
              />
            </svg>
            <p
              className={`absolute inset-0 flex items-center justify-center text-4xl sm:text-5xl font-bold font-mono tracking-wider ${isFocus ? 'text-[#aac7ff]' : 'text-[#ffe082]'}`}
              role="timer" aria-live="off"
            >
              {formatTime(pomo.timeLeft)}
            </p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-widest uppercase border ${isFocus ? 'bg-[#212433] text-[#aac7ff] border-[#30374d]' : 'bg-[#332a15] text-[#ffe082] border-[#4f4007]'}`}>
              {pomo.mode} Mode
            </span>
            <span className="flex items-center gap-2 text-xs text-neutral-300" aria-label={sessionLabel}>
              <span className="flex gap-1.5" aria-hidden="true">
                {Array.from({ length: cycle }, (_, i) => {
                  const done = pomo.mode === 'Long Break' || i < doneInCycle;
                  const current = pomo.mode === 'Focus' && i === doneInCycle;
                  return (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full transition-colors ${done ? 'bg-[#aac7ff]' : 'bg-[#2d2b30]'} ${current ? 'ring-2 ring-[#aac7ff]/60 ring-offset-2 ring-offset-[#10131f]' : ''}`}
                    />
                  );
                })}
              </span>
              {sessionLabel}
            </span>
          </div>
        </div>

        <div className="w-full border-t border-b border-neutral-800/60 py-3.5 my-1 min-h-[72px] flex flex-col justify-center items-center">
          {activeTask ? (
            <div className="space-y-1 w-full px-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 flex items-center justify-center gap-1">
                <Target className="h-3 w-3 text-[#ffb4a2]" aria-hidden="true" /> Active Target Objective
              </span>
              <p className="text-xs text-[#e3e3e3] font-medium text-center line-clamp-2 break-words">{activeTask.text}</p>
              <span className="text-[11px] text-neutral-400 block text-center">
                {activeTask.dueDate && <>Due: {formatDisplayDate(activeTask.dueDate)}</>}
                {activeTask.focusMinutes > 0 && <> · {activeTask.focusMinutes} min focused</>}
              </span>
            </div>
          ) : (
            <div className="text-center text-neutral-400 px-4 space-y-1">
              <p className="text-xs italic">No focus anchor active</p>
              <p className="text-[11px] text-neutral-400">Click a task card on the right to pin it here.</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 w-full">
          <button
            onClick={pomo.reset} aria-label="Reset timer" title="Reset timer"
            className="tap flex items-center justify-center p-2.5 border border-transparent text-neutral-400 hover:text-white hover:bg-white/5 rounded-full transition-colors"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            onClick={onToggle}
            title="Start / pause (Space)"
            className={`tap min-w-[132px] px-7 py-3 rounded-full text-sm font-semibold transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95 ${
              pomo.running
                ? 'bg-[#3d1d1d] text-[#ffb4ab] border border-[#601414] hover:bg-[#4a2424]'
                : isFocus
                  ? 'bg-[#aac7ff] text-[#002f66] hover:bg-[#c0d6ff] shadow-[#aac7ff]/20'
                  : 'bg-[#ffe082] text-[#3a2d00] hover:bg-[#ffe9a3] shadow-[#ffe082]/20'
            }`}
          >
            {pomo.running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            {pomo.running ? 'Pause' : 'Start'}
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)} aria-label="Timer settings" aria-expanded={showConfig} title="Timer settings"
            className={`tap flex items-center justify-center p-2.5 rounded-full border transition-colors ${showConfig ? 'bg-[#aac7ff] text-[#002f66] border-[#aac7ff]' : 'border-transparent text-neutral-400 hover:text-white hover:bg-white/5'}`}
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[11px] text-neutral-400 -mt-2">
          <button onClick={() => pomo.switchMode(isFocus ? 'Break' : 'Focus')} className="tap underline underline-offset-2 hover:text-white transition-colors px-1">
            Switch to {isFocus ? 'break' : 'focus'}
          </button>
          {' · '}Space to start or pause
        </p>

        {showConfig && (
          <div className="w-full p-4 bg-[#1c1b1f] border border-[#2d2b30] rounded-xl text-xs text-left space-y-4 animate-fade-in shadow-inner">
            <div>
              <span className="text-[11px] font-bold text-[#aac7ff] tracking-wider block uppercase mb-2">Interval Durations (min)</span>
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Focus" value={prefs.focusLength} min={1} max={180} onChange={(v) => setPref('focusLength', v)} />
                <NumberField label="Break" value={prefs.breakLength} min={1} max={60} onChange={(v) => setPref('breakLength', v)} />
                <NumberField label="Long break" value={prefs.longBreakLength} min={1} max={90} onChange={(v) => setPref('longBreakLength', v)} />
                <NumberField label="Sessions per cycle" value={prefs.sessionsBeforeLong} min={2} max={12} onChange={(v) => setPref('sessionsBeforeLong', v)} />
              </div>
              <label className="flex items-center justify-between mt-3 text-[11px] text-neutral-300">
                Auto-start next interval
                <Toggle checked={prefs.autoStart} onChange={(v) => setPref('autoStart', v)} label="Auto-start next interval" />
              </label>
            </div>

            <div className="border-t border-neutral-800/80 pt-3 space-y-3">
              <span className="text-[11px] font-bold text-[#aac7ff] tracking-wider uppercase flex items-center gap-1.5">
                <Bell className="h-3 w-3" aria-hidden="true" /> Alerts &amp; Audio
              </span>

              <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                <label className="flex items-center justify-between text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableTimerChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" aria-hidden="true" /> : <VolumeX className="h-3 w-3 text-neutral-400" aria-hidden="true" />}
                    Timer End Chime
                  </span>
                  <Toggle checked={prefs.enableTimerChime} onChange={(v) => setPref('enableTimerChime', v)} label="Timer end chime" />
                </label>
                <label className="flex items-center justify-between border-t border-neutral-900 pt-2 text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableTaskChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" aria-hidden="true" /> : <VolumeX className="h-3 w-3 text-neutral-400" aria-hidden="true" />}
                    Task Completed Chime
                  </span>
                  <Toggle checked={prefs.enableTaskChime} onChange={(v) => setPref('enableTaskChime', v)} label="Task completed chime" />
                </label>
              </div>

              <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                <label className="flex items-center justify-between text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableReminders ? <Bell className="h-3 w-3 text-[#ffe082]" aria-hidden="true" /> : <BellOff className="h-3 w-3 text-neutral-400" aria-hidden="true" />}
                    Pending Task Reminders
                  </span>
                  <Toggle checked={prefs.enableReminders} onChange={(v) => setPref('enableReminders', v)} label="Pending task reminders" />
                </label>
                {prefs.enableReminders && (
                  <div className="flex items-center gap-2 pt-1 border-t border-neutral-900 mt-1">
                    <label className="text-[11px] text-neutral-400 flex-1" htmlFor="reminder-hours">Frequency cycle:</label>
                    <div className="flex items-center gap-1.5 w-24">
                      <input
                        id="reminder-hours" type="number" min="1" max="24" value={prefs.reminderIntervalHours}
                        onChange={(e) => setPref('reminderIntervalHours', clamp(parseInt(e.target.value, 10) || 1, 1, 24))}
                        className="w-full bg-[#1c1b1f] border border-[#49454f] rounded px-1.5 py-0.5 text-center text-xs focus:outline-none focus:border-[#aac7ff]"
                      />
                      <span className="text-[11px] text-neutral-400">hrs</span>
                    </div>
                  </div>
                )}
              </div>

              {notifPermission === 'default' && (
                <button onClick={onEnableNotifications} className="w-full py-1.5 bg-[#212433] border border-[#30374d] text-[#aac7ff] rounded-lg text-[11px] font-medium hover:bg-[#2a3047]">
                  Enable desktop notifications
                </button>
              )}
              {notifPermission === 'denied' && (
                <p className="text-[11px] text-[#ffb4a2]">Notifications are blocked in your browser settings for this site.</p>
              )}
              {notifPermission === 'unsupported' && (
                <p className="text-[11px] text-neutral-400">This browser doesn&apos;t support desktop notifications.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

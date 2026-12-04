import { useState } from 'react';
import { Plus, Play, Pause, RotateCcw, Sliders, Target, Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import { clamp, formatDisplayDate, formatTime } from '../utils';

const NumberField = ({ label, value, min, max, onChange }) => (
  <div className="space-y-1">
    <label className="text-neutral-400 block text-[10px]">{label}</label>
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

  return (
    <div className="md:col-span-2 bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-6 flex flex-col gap-5 shadow-lg h-full sticky top-8">
      <div className="flex items-center gap-2 border-b border-neutral-800/60 pb-3">
        <Plus className="h-4 w-4 text-[#aac7ff]" aria-hidden="true" />
        <h2 className="text-xs font-semibold tracking-widest text-[#919191] uppercase">Time Box Deck</h2>
      </div>

      <div className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-5">
        <div className="space-y-1 select-none w-full">
          <p
            className={`text-6xl font-bold font-mono tracking-wider transition-all duration-300 ${isFocus ? 'text-[#aac7ff]' : 'text-[#ffe082]'}`}
            role="timer" aria-live="off"
          >
            {formatTime(pomo.timeLeft)}
          </p>
          <div className="flex justify-center items-center gap-2 pt-1.5">
            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-widest uppercase border ${isFocus ? 'bg-[#212433] text-[#aac7ff] border-[#30374d]' : 'bg-[#332a15] text-[#ffe082] border-[#4f4007]'}`}>
              {pomo.mode} Mode
            </span>
            <span className="flex gap-1" aria-label={`${doneInCycle} of ${cycle} focus sessions done`}>
              {Array.from({ length: cycle }, (_, i) => (
                <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < doneInCycle ? 'bg-[#aac7ff]' : 'bg-[#2d2b30]'}`} />
              ))}
            </span>
          </div>
        </div>

        <div className="w-full border-t border-b border-neutral-800/60 py-3.5 my-1 min-h-[72px] flex flex-col justify-center items-center">
          {activeTask ? (
            <div className="space-y-1 w-full px-2">
              <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 flex items-center justify-center gap-1">
                <Target className="h-3 w-3 text-[#ffb4a2]" aria-hidden="true" /> Active Target Objective
              </span>
              <p className="text-xs text-[#e3e3e3] font-medium text-center line-clamp-2 break-words">{activeTask.text}</p>
              <span className="text-[9px] text-neutral-500 block text-center">
                {activeTask.dueDate && <>Due: {formatDisplayDate(activeTask.dueDate)}</>}
                {activeTask.focusMinutes > 0 && <> · {activeTask.focusMinutes} min focused</>}
              </span>
            </div>
          ) : (
            <div className="text-center text-neutral-600 px-4 space-y-1">
              <p className="text-xs italic">No focus anchor active</p>
              <p className="text-[10px] text-neutral-500">Click a task card on the right to pin it here.</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 w-full">
          <button
            onClick={() => pomo.switchMode(isFocus ? 'Break' : 'Focus')}
            className="px-3 py-2 bg-[#1c1b1f] border border-[#2d2b30] hover:border-neutral-500 text-neutral-400 hover:text-white rounded-xl text-[11px] font-medium transition-colors"
          >
            Switch Mode
          </button>
          <button
            onClick={onToggle}
            title="Start / pause (Space)"
            className={`px-4 py-2 rounded-xl text-[11px] font-medium transition-all flex items-center gap-1.5 border ${pomo.running ? 'bg-[#3d1d1d] text-[#ffb4ab] border-[#601414]' : 'bg-[#212433] text-[#aac7ff] border-[#30374d] hover:bg-[#2a3047]'}`}
          >
            {pomo.running ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {pomo.running ? 'Pause' : 'Start'}
          </button>
          <button
            onClick={pomo.reset} aria-label="Reset timer" title="Reset timer"
            className="p-2 bg-[#25232a] border border-[#49454f] text-neutral-400 hover:text-white rounded-xl transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)} aria-label="Timer settings" aria-expanded={showConfig} title="Timer settings"
            className={`p-2 rounded-xl border transition-colors ${showConfig ? 'bg-[#aac7ff] text-[#002f66] border-[#aac7ff]' : 'bg-[#25232a] border-[#49454f] text-neutral-400 hover:text-white'}`}
          >
            <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[9px] text-neutral-600 -mt-2">Press Space to start or pause</p>

        {showConfig && (
          <div className="w-full p-4 bg-[#1c1b1f] border border-[#2d2b30] rounded-xl text-xs text-left space-y-4 animate-fade-in shadow-inner">
            <div>
              <span className="text-[10px] font-bold text-[#aac7ff] tracking-wider block uppercase mb-2">Interval Durations (min)</span>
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
              <span className="text-[10px] font-bold text-[#aac7ff] tracking-wider uppercase flex items-center gap-1.5">
                <Bell className="h-3 w-3" aria-hidden="true" /> Alerts &amp; Audio
              </span>

              <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                <label className="flex items-center justify-between text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableTimerChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" aria-hidden="true" /> : <VolumeX className="h-3 w-3 text-neutral-600" aria-hidden="true" />}
                    Timer End Chime
                  </span>
                  <Toggle checked={prefs.enableTimerChime} onChange={(v) => setPref('enableTimerChime', v)} label="Timer end chime" />
                </label>
                <label className="flex items-center justify-between border-t border-neutral-900 pt-2 text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableTaskChime ? <Volume2 className="h-3 w-3 text-[#bacfbc]" aria-hidden="true" /> : <VolumeX className="h-3 w-3 text-neutral-600" aria-hidden="true" />}
                    Task Completed Chime
                  </span>
                  <Toggle checked={prefs.enableTaskChime} onChange={(v) => setPref('enableTaskChime', v)} label="Task completed chime" />
                </label>
              </div>

              <div className="space-y-2 bg-[#121212] p-2.5 rounded-xl border border-neutral-800/60">
                <label className="flex items-center justify-between text-neutral-300 text-[11px]">
                  <span className="flex items-center gap-1">
                    {prefs.enableReminders ? <Bell className="h-3 w-3 text-[#ffe082]" aria-hidden="true" /> : <BellOff className="h-3 w-3 text-neutral-600" aria-hidden="true" />}
                    Pending Task Reminders
                  </span>
                  <Toggle checked={prefs.enableReminders} onChange={(v) => setPref('enableReminders', v)} label="Pending task reminders" />
                </label>
                {prefs.enableReminders && (
                  <div className="flex items-center gap-2 pt-1 border-t border-neutral-900 mt-1">
                    <label className="text-[10px] text-neutral-400 flex-1" htmlFor="reminder-hours">Frequency cycle:</label>
                    <div className="flex items-center gap-1.5 w-24">
                      <input
                        id="reminder-hours" type="number" min="1" max="24" value={prefs.reminderIntervalHours}
                        onChange={(e) => setPref('reminderIntervalHours', clamp(parseInt(e.target.value, 10) || 1, 1, 24))}
                        className="w-full bg-[#1c1b1f] border border-[#49454f] rounded px-1.5 py-0.5 text-center text-xs focus:outline-none focus:border-[#aac7ff]"
                      />
                      <span className="text-[10px] text-neutral-500">hrs</span>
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
                <p className="text-[10px] text-[#ffb4a2]">Notifications are blocked in your browser settings for this site.</p>
              )}
              {notifPermission === 'unsupported' && (
                <p className="text-[10px] text-neutral-500">This browser doesn&apos;t support desktop notifications.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

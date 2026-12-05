import { useMemo, useState } from 'react';
import { lastNDays, normalizeDate } from '../utils';

export default function StatsView({ completedTasks, buckets, focusLog }) {
  const [filter, setFilter] = useState('All');

  const { chartData, maxTotal, priorities, sessions, minutes } = useMemo(() => {
    const completions = filter === 'All' ? completedTasks : completedTasks.filter((t) => t.bucket === filter);
    const days = lastNDays(7);
    const byDay = Object.fromEntries(days.map((d) => [d, { High: 0, Medium: 0, Low: 0, total: 0 }]));
    const lifetime = { High: 0, Medium: 0, Low: 0 };

    completions.forEach((task) => {
      const p = lifetime[task.priority] !== undefined ? task.priority : 'Medium';
      lifetime[p] += 1;
      const day = byDay[normalizeDate(task.completedAt)];
      if (day) {
        day[p] += 1;
        day.total += 1;
      }
    });

    const recent = focusLog.filter((entry) => byDay[entry.date]);
    return {
      chartData: days.map((date) => ({ date, ...byDay[date] })),
      maxTotal: Math.max(0, ...days.map((d) => byDay[d].total)),
      priorities: lifetime,
      sessions: recent.length,
      minutes: recent.reduce((sum, entry) => sum + (entry.minutes || 0), 0),
    };
  }, [completedTasks, focusLog, filter]);

  const tile = (label, value, color) => (
    <div className="bg-[#121212] border border-[#2d2b30] p-3.5 rounded-xl text-center space-y-1">
      <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color }}>{label}</span>
      <p className="text-xl font-mono font-bold text-[#e3e3e3]">{value}</p>
    </div>
  );

  return (
    <div className="w-full max-w-5xl bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-6 flex flex-col gap-6 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/60 pb-4">
        <div>
          <h2 className="text-base font-medium text-[#e3e3e3]">Metrics &amp; Core Insights</h2>
          <p className="text-[11px] text-neutral-400 mt-0.5">Real-time breakdown of tasks processed across workstreams.</p>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-[#919191] font-medium">
          Filter Deck:
          <select
            value={filter} onChange={(e) => setFilter(e.target.value)}
            className="bg-[#121212] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#aac7ff] cursor-pointer"
          >
            <option value="All">All Categories</option>
            {buckets.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {tile('High Priority', priorities.High, '#ffb4ab')}
        {tile('Medium Priority', priorities.Medium, '#ffe082')}
        {tile('Low Priority', priorities.Low, '#c2e7ff')}
        {tile('Focus Sessions (7d)', sessions, '#aac7ff')}
        {tile('Focus Minutes (7d)', minutes, '#bacfbc')}
      </div>

      <div className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-4 space-y-4">
        <span className="text-[11px] font-bold text-[#919191] uppercase tracking-wider block">Completion Engine Output (Last 7 Days)</span>
        <div className="h-40 flex items-end justify-between gap-2 pt-2 border-b border-neutral-800 px-2">
          {chartData.map((day) => {
            const pct = maxTotal > 0 ? (day.total / maxTotal) * 100 : 0;
            return (
              <div key={day.date} className="flex flex-col items-center flex-1 group relative h-full justify-end">
                <div className="absolute bottom-full mb-2 bg-[#1c1b1f] border border-[#49454f] rounded-lg p-2 text-[11px] text-[#e3e3e3] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 space-y-0.5 shadow-xl min-w-[75px] text-center">
                  <p className="font-bold border-b border-neutral-800 pb-0.5 mb-1">{day.date}</p>
                  <p className="text-[#ffb4ab]">High: {day.High}</p>
                  <p className="text-[#ffe082]">Med: {day.Medium}</p>
                  <p className="text-[#c2e7ff]">Low: {day.Low}</p>
                  <p className="font-bold text-[#aac7ff] pt-0.5 border-t border-neutral-800 mt-0.5">Total: {day.total}</p>
                </div>
                <div
                  className="w-full rounded-t-md transition-all duration-500 bg-[#aac7ff]/10 group-hover:bg-[#aac7ff]/20 flex flex-col justify-end overflow-hidden"
                  style={{ height: day.total ? `${Math.max(8, pct)}%` : '2px' }}
                  role="img" aria-label={`${day.date}: ${day.total} completed`}
                >
                  {/* Segment heights are proportional to each priority's count */}
                  {day.High > 0 && <div className="bg-[#ffb4ab]/80" style={{ flexGrow: day.High, flexBasis: 0 }} />}
                  {day.Medium > 0 && <div className="bg-[#ffe082]/80" style={{ flexGrow: day.Medium, flexBasis: 0 }} />}
                  {day.Low > 0 && <div className="bg-[#c2e7ff]/80" style={{ flexGrow: day.Low, flexBasis: 0 }} />}
                </div>
                <span className="text-[10px] text-neutral-400 mt-2 font-mono">{day.date.slice(5).replace('-', '/')}</span>
              </div>
            );
          })}
        </div>
        {maxTotal === 0 && <p className="text-xs text-neutral-400 italic text-center">No completed tasks in the last 7 days yet.</p>}
        <div className="flex justify-center gap-4 text-[11px] text-neutral-400 pt-1">
          <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#ffb4ab] rounded-full" /> High</div>
          <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#ffe082] rounded-full" /> Medium</div>
          <div className="flex items-center gap-1.5"><div className="h-1.5 w-1.5 bg-[#c2e7ff] rounded-full" /> Low</div>
        </div>
      </div>
    </div>
  );
}

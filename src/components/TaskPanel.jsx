import { useMemo, useState } from 'react';
import {
  Plus, Settings, Trash2, CheckCircle, ShieldAlert, Calendar, Target, Pencil, Undo2, GripVertical, ListOrdered, Clock,
} from 'lucide-react';
import {
  PRIORITY_WEIGHTS, formatDisplayDate, getBucketStyle, getPriorityStyle, getTodayString, isOverdue,
} from '../utils';

const PRIORITY_COLORS = { High: '#ffb4ab', Medium: '#ffe082', Low: '#c2e7ff' };
const fieldClass = 'bg-[#1c1b1f] border border-[#49454f] text-[#e3e3e3] text-[11px] rounded-lg px-2 py-1 focus:outline-none focus:border-[#aac7ff]';
const iconBtn = 'tap h-8 w-8 rounded-xl bg-[#25232a] border border-[#49454f] flex items-center justify-center transition-all flex-shrink-0';
// Pointer devices: edit/delete appear on hover or keyboard focus. Touch devices: always visible.
const revealOnHover = 'sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 sm:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100';

export default function TaskPanel({
  tasks, completedTasks, buckets, activeId,
  onSelect, onComplete, onRestore, onDelete, onEdit, onAdd, onReorder,
  onAddBucket, onRemoveBucket, onClearHistory,
}) {
  const [sortBy, setSortBy] = useState('priority');
  const [filter, setFilter] = useState('all');
  const [showBuckets, setShowBuckets] = useState(false);
  const [newBucket, setNewBucket] = useState('');

  const [text, setText] = useState('');
  const [bucket, setBucket] = useState(buckets[0]);
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(getTodayString());

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dragId, setDragId] = useState(null);

  const today = getTodayString();
  const formBucket = buckets.includes(bucket) ? bucket : buckets[0];

  const visibleTasks = useMemo(() => {
    const list = filter === 'today' ? tasks.filter((t) => !t.dueDate || t.dueDate <= today) : [...tasks];
    if (sortBy === 'priority') {
      return list.sort((a, b) => (PRIORITY_WEIGHTS[b.priority] || 2) - (PRIORITY_WEIGHTS[a.priority] || 2));
    }
    if (sortBy === 'dueDate') {
      return list.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
    }
    return list; // manual: stored order
  }, [tasks, sortBy, filter, today]);

  const submitTask = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAdd({ text: text.trim(), bucket: formBucket, priority, dueDate: dueDate || getTodayString() });
    setText('');
    setDueDate(getTodayString());
  };

  const startEdit = (task) => {
    setEditingId(task.id);
    setDraft({ text: task.text, bucket: task.bucket, priority: task.priority, dueDate: task.dueDate || '' });
  };
  const saveEdit = () => {
    if (draft.text.trim()) onEdit(editingId, { ...draft, text: draft.text.trim() });
    setEditingId(null);
  };

  const sortBtn = (key, Icon, label) => (
    <button
      onClick={() => setSortBy(key)} aria-pressed={sortBy === key}
      className={`tap px-2 py-1 rounded-md transition-all flex items-center justify-center gap-1 ${sortBy === key ? 'bg-[#25232a] text-[#aac7ff] font-semibold' : 'hover:text-white'}`}
    >
      <Icon className="h-2.5 w-2.5" aria-hidden="true" /> {label}
    </button>
  );

  return (
    <div className="md:col-span-3 bg-[#1c1b1f] border border-[#2d2b30] rounded-[32px] p-4 sm:p-6 flex flex-col gap-5 shadow-lg">
      <div>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xs font-semibold tracking-widest text-[#919191] uppercase">Active Tasks Deck</h2>
            <div className="flex items-center bg-[#121212] border border-[#2d2b30] rounded-lg p-0.5 text-[11px] font-medium text-neutral-400">
              {sortBtn('priority', ShieldAlert, 'Priority')}
              {sortBtn('dueDate', Calendar, 'Calendar')}
              {sortBtn('manual', ListOrdered, 'Manual')}
            </div>
            <div className="flex items-center bg-[#121212] border border-[#2d2b30] rounded-lg p-0.5 text-[11px] font-medium text-neutral-400">
              {[['all', 'All'], ['today', 'Today']].map(([key, label]) => (
                <button
                  key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}
                  className={`tap px-2 py-1 rounded-md transition-all ${filter === key ? 'bg-[#25232a] text-[#aac7ff] font-semibold' : 'hover:text-white'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => setShowBuckets(!showBuckets)} aria-label="Manage categories" aria-expanded={showBuckets}
            className={`tap flex items-center justify-center p-1.5 rounded-lg border transition-colors ${showBuckets ? 'bg-[#aac7ff] text-[#002f66] border-[#aac7ff]' : 'bg-[#25232a] border-[#49454f] text-[#919191] hover:text-[#e3e3e3]'}`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {showBuckets && (
          <div className="mb-4 p-4 bg-[#121212] border border-[#2d2b30] rounded-2xl space-y-3">
            <span className="text-[11px] font-semibold text-[#aac7ff] uppercase block tracking-wider">Manage Categories</span>
            <div className="flex flex-wrap gap-1.5 py-0.5">
              {buckets.map((b) => (
                <div key={b} className="flex items-center gap-1 px-2.5 py-0.5 bg-[#1c1b1f] border border-[#2d2b30] rounded-full text-[11px]">
                  <span>{b}</span>
                  {buckets.length > 1 && (
                    <button onClick={() => onRemoveBucket(b)} aria-label={`Remove category ${b}`} className="text-[#ffb4a2] hover:text-[#ff8f73] font-bold ml-1.5">×</button>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-neutral-400">Tasks in a removed category move to &quot;{buckets[0]}&quot;.</p>
            <form onSubmit={(e) => { e.preventDefault(); onAddBucket(newBucket); setNewBucket(''); }} className="flex gap-2 pt-1">
              <input
                type="text" placeholder="New category name..." aria-label="New category name" maxLength={60}
                value={newBucket} onChange={(e) => setNewBucket(e.target.value)}
                className="bg-[#1c1b1f] border border-[#49454f] rounded-xl px-3 py-1.5 text-xs text-[#e3e3e3] flex-1 focus:outline-none focus:border-[#aac7ff]"
              />
              <button type="submit" className="px-3 bg-[#aac7ff] text-[#002f66] rounded-xl font-medium text-xs hover:bg-[#b6c4ff]">Add</button>
            </form>
          </div>
        )}

        <div className="space-y-2 max-h-[60vh] sm:max-h-[290px] overflow-y-auto pr-1">
          {visibleTasks.map((task) => {
            const isTarget = activeId === task.id;
            const overdue = isOverdue(task.dueDate, today);

            if (editingId === task.id && draft) {
              return (
                <div key={task.id} className="p-3.5 bg-[#121212] border border-[#aac7ff] rounded-xl space-y-2">
                  <input
                    autoFocus type="text" aria-label="Task text" maxLength={500} value={draft.text}
                    onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingId(null); }}
                    className="w-full bg-[#1c1b1f] border border-[#49454f] rounded-lg px-2 py-1.5 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label="Category" value={buckets.includes(draft.bucket) ? draft.bucket : buckets[0]} onChange={(e) => setDraft({ ...draft, bucket: e.target.value })} className={fieldClass}>
                      {buckets.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                    <select aria-label="Priority" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })} className={fieldClass}>
                      <option>High</option><option>Medium</option><option>Low</option>
                    </select>
                    <input type="date" aria-label="Due date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} style={{ colorScheme: 'dark' }} className={`${fieldClass} cursor-pointer`} />
                    <div className="ml-auto flex gap-2">
                      <button onClick={() => setEditingId(null)} className="px-2.5 py-1 text-[11px] text-neutral-400 hover:text-white">Cancel</button>
                      <button onClick={saveEdit} className="px-3 py-1 bg-[#aac7ff] text-[#002f66] rounded-lg text-[11px] font-semibold">Save</button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={task.id}
                draggable={sortBy === 'manual'}
                onDragStart={() => setDragId(task.id)}
                onDragOver={(e) => { if (sortBy === 'manual') e.preventDefault(); }}
                onDrop={() => { if (dragId) onReorder(dragId, task.id); setDragId(null); }}
                onDragEnd={() => setDragId(null)}
                onClick={() => onSelect(task.id)}
                className={`relative overflow-hidden p-3.5 pl-5 bg-[#121212] border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 group transition-all duration-200 cursor-pointer ${isTarget ? 'border-[#aac7ff] bg-[#171a24]' : 'border-[#2d2b30] hover:border-[#43474e]'} ${dragId === task.id ? 'opacity-40' : ''}`}
              >
                <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium }} aria-hidden="true" />
                {sortBy === 'manual' && <GripVertical className="h-4 w-4 text-neutral-400 cursor-grab flex-shrink-0" aria-hidden="true" />}
                <div className="flex flex-col min-w-0 flex-1 gap-2">
                  <span className="text-xs font-medium text-[#e3e3e3] break-words flex items-center gap-1.5">
                    {isTarget && <Target className="h-3 w-3 text-[#ffb4a2] flex-shrink-0 animate-pulse" aria-hidden="true" />}
                    {task.text}
                  </span>
                  <div className="flex items-center flex-wrap gap-2 text-[11px] text-[#919191]">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] uppercase tracking-wide font-bold ${getPriorityStyle(task.priority)}`}>{task.priority}</span>
                    <span className={`px-2 py-0.5 rounded-full border ${getBucketStyle(task.bucket)}`}>{task.bucket}</span>
                    <span className={`flex items-center gap-1 ${overdue ? 'text-[#ffb4ab]' : ''}`}>
                      <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                      {overdue ? 'Overdue' : 'Due'}: <strong className={overdue ? 'text-[#ffb4ab]' : 'text-neutral-300'}>{formatDisplayDate(task.dueDate)}</strong>
                    </span>
                    {task.focusMinutes > 0 && (
                      <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5" aria-hidden="true" />{task.focusMinutes} min</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto flex-shrink-0">
                  <button
                    onClick={(e) => { e.stopPropagation(); startEdit(task); }} aria-label={`Edit task: ${task.text}`}
                    className={`${iconBtn} ${revealOnHover} text-neutral-400 hover:text-white`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(task.id); }} aria-label={`Delete task: ${task.text}`}
                    className={`${iconBtn} ${revealOnHover} text-neutral-400 hover:text-[#ffb4a2]`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onComplete(task.id); }} aria-label={`Complete task: ${task.text}`}
                    className={`${iconBtn} text-[#bacfbc] hover:bg-[#bacfbc] hover:text-[#002f66] hover:border-[#bacfbc] text-xs font-bold`}
                  >
                    ✓
                  </button>
                </div>
              </div>
            );
          })}
          {visibleTasks.length === 0 && (
            <div className="text-center py-8 border border-dashed border-[#2d2b30] rounded-xl bg-[#151418]">
              <p className="text-xs text-[#79747e]">
                {tasks.length > 0 ? 'Nothing due today. Switch the filter to All to see everything.' : 'No active tasks. Use the entry deck below to add objectives.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-neutral-800/60 pt-4">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Completed Tasks</span>
            <span className="text-[11px] px-2 py-0.5 bg-[#2d332d] text-[#bacfbc] border border-[#3b453b] rounded-full font-bold">{completedTasks.length} total</span>
          </div>
          {completedTasks.length > 0 && (
            <button onClick={onClearHistory} className="text-[11px] text-neutral-400 hover:text-[#ffb4a2] transition-colors flex items-center gap-1 underline underline-offset-2">
              <Trash2 className="h-3 w-3" aria-hidden="true" /> Clear History
            </button>
          )}
        </div>
        <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-1">
          {completedTasks.map((task, idx) => (
            <div key={task.id || idx} className="p-2.5 bg-[#141416] border border-[#232225] rounded-xl flex items-center justify-between opacity-60 hover:opacity-100 transition-opacity">
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs text-neutral-400 line-through truncate">{task.text}</span>
                <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 mt-0.5">
                  <span className="uppercase tracking-wider font-semibold">{task.bucket}</span><span>•</span>
                  <span>Priority: {task.priority}</span><span>•</span>
                  <span>Completed: {task.completedAt ? formatDisplayDate(task.completedAt) : 'Recent'}</span>
                </div>
              </div>
              <button onClick={() => onRestore(idx)} aria-label={`Restore task: ${task.text}`} title="Move back to active tasks" className="tap flex items-center justify-center ml-2 p-1 text-neutral-400 hover:text-[#aac7ff] flex-shrink-0">
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <CheckCircle className="h-3.5 w-3.5 text-[#bacfbc] flex-shrink-0 ml-1" aria-hidden="true" />
            </div>
          ))}
          {completedTasks.length === 0 && <p className="text-[11px] text-neutral-400 text-center py-2 italic">Completed items will appear here.</p>}
        </div>
      </div>

      <form onSubmit={submitTask} className="bg-[#121212] border border-[#2d2b30] rounded-2xl p-3.5 mt-1 space-y-3">
        <input
          type="text" placeholder="Add a new task..." aria-label="New task" maxLength={500}
          value={text} onChange={(e) => setText(e.target.value)}
          className="w-full bg-[#1c1b1f] border border-[#49454f] rounded-xl px-3 py-2 text-xs text-[#e3e3e3] focus:outline-none focus:border-[#aac7ff]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-[11px] text-[#919191] font-medium">Category:
              <select value={formBucket} onChange={(e) => setBucket(e.target.value)} className={`${fieldClass} cursor-pointer`}>
                {buckets.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-[#919191] font-medium">Priority:
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={`${fieldClass} cursor-pointer`}>
                <option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-[#919191] font-medium">Due Date:
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={{ colorScheme: 'dark' }} className={`${fieldClass} cursor-pointer text-center`} />
            </label>
          </div>
          <button type="submit" className="tap px-4 py-1.5 bg-[#aac7ff] text-[#002f66] rounded-xl font-bold text-xs hover:bg-[#b6c4ff] transition-colors flex items-center gap-1 ml-auto">
            <Plus className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" /> Add Task
          </button>
        </div>
      </form>
    </div>
  );
}

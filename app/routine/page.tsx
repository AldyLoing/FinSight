'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Check, Shell } from '@/components/life/Shell';
import { create, list, remove, update, useLife, useToday, type Habit, type HabitLog, type Task } from '@/lib/life/client';
import { streak } from '@/lib/life/stats';
import { shiftDate } from '@/lib/utils/period';

export default function RoutinePage() {
  const today = useToday();
  const { data, error, busy, run, reload } = useLife(today ? () => Promise.all([
    list<Habit>('habits'), list<HabitLog>('habit-logs', `?from=${shiftDate(today, -365)}`), list<Task>('tasks'),
  ]) : null, today);
  const [allHabits = [], logs = [], tasks = []] = data ?? [];
  const habits = allHabits.filter(h => !h.archived);
  const days = today ? Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6)) : [];
  const [habit, setHabit] = useState('');
  const [task, setTask] = useState({ title: '', due_date: '', due_time: '' });
  const open = tasks.filter(t => !t.done);
  const groups = [
    { title: 'Hari ini dan terlambat', items: open.filter(t => !t.due_date || t.due_date <= today) },
    { title: 'Akan datang', items: open.filter(t => t.due_date && t.due_date > today) },
    { title: 'Selesai', items: tasks.filter(t => t.done).slice(-10) },
  ];
  const format = (value: string, options: Intl.DateTimeFormatOptions) => new Date(value + 'T00:00:00Z').toLocaleDateString('id-ID', { ...options, timeZone: 'UTC' });

  return <Shell sub="Kebiasaan dan tugas" title="Rutin" error={error} onRetry={reload}>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="panel space-y-4">
        <h2 className="section-title">Kebiasaan · 7 hari</h2>
        {habits.map(h => {
          const dates = new Set(logs.filter(l => l.habit_id === h.id).map(l => l.log_date));
          return <div key={h.id}>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 break-words">{h.name}</p>
              <div className="flex shrink-0 items-center gap-1"><span className="text-sm text-muted">{streak(dates, today)} hari beruntun</span>
                <button className="icon-button" aria-label={'Hapus kebiasaan ' + h.name} disabled={busy}
                  onClick={() => confirm(`Hapus kebiasaan ${h.name}? Riwayatnya disimpan.`) && run(() => update('habits', h.id, { archived: true }))}><Trash2 size={16} aria-hidden /></button></div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map(day => <button key={day} disabled={busy} aria-pressed={dates.has(day)} aria-label={`${h.name}, ${format(day, { day: 'numeric', month: 'long' })}`}
                className={`min-h-11 rounded-lg text-xs font-semibold ${dates.has(day) ? 'bg-lime text-[#111318]' : 'bg-paper text-muted'}`}
                onClick={() => run(() => dates.has(day) ? remove('habit-logs', logs.find(l => l.habit_id === h.id && l.log_date === day)!.id)
                  : create('habit-logs', { habit_id: h.id, log_date: day }))}>{format(day, { weekday: 'narrow' })}<br />{Number(day.slice(8))}</button>)}
            </div>
          </div>;
        })}
        {data && !habits.length && <p className="text-muted">Tambahkan kebiasaan pertama, misalnya minum air atau membaca.</p>}
        <form className="flex gap-2" onSubmit={async e => { e.preventDefault(); if (await run(() => create('habits', { name: habit }))) setHabit(''); }}>
          <input className="field" aria-label="Kebiasaan baru" placeholder="Kebiasaan baru" required maxLength={200} value={habit} onChange={e => setHabit(e.target.value)} />
          <button className="action shrink-0" disabled={busy}>Tambah</button>
        </form>
      </section>

      <section className="panel space-y-3">
        <h2 className="section-title">Tugas dan jadwal</h2>
        <form className="space-y-2" onSubmit={async e => {
          e.preventDefault();
          if (await run(() => create('tasks', { title: task.title, due_date: task.due_date || null, due_time: task.due_time || null }))) setTask({ title: '', due_date: '', due_time: '' });
        }}>
          <input className="field" aria-label="Tugas baru" placeholder="Tugas atau jadwal baru" required maxLength={200} value={task.title} onChange={e => setTask({ ...task, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input className="field" type="date" aria-label="Tanggal tenggat" value={task.due_date} onChange={e => setTask({ ...task, due_date: e.target.value })} />
            <input className="field" type="time" aria-label="Jam" value={task.due_time} onChange={e => setTask({ ...task, due_time: e.target.value })} />
          </div>
          <button className="action w-full" disabled={busy}>Tambah tugas</button>
        </form>
        {groups.map(group => !!group.items.length && <div key={group.title}>
          <h3 className="mt-3 text-sm font-bold text-muted">{group.title}</h3>
          <div className="divide-y divide-line">{group.items.map(t => <div key={t.id} className="flex items-center gap-1">
            <Check label={t.title} checked={t.done} disabled={busy} onChange={done => run(() => update('tasks', t.id, { done }))}
              meta={[t.due_date && t.due_date !== today && format(t.due_date, { day: 'numeric', month: 'short' }), t.due_time?.slice(0, 5)].filter(Boolean).join(' ')} />
            <button className="icon-button" aria-label={'Hapus tugas ' + t.title} disabled={busy} onClick={() => confirm(`Hapus tugas ${t.title}?`) && run(() => remove('tasks', t.id))}><Trash2 size={16} aria-hidden /></button>
          </div>)}</div>
        </div>)}
        {data && !tasks.length && <p className="text-muted">Belum ada tugas.</p>}
      </section>
    </div>
  </Shell>;
}

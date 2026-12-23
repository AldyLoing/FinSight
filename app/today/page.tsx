'use client';

import Link from 'next/link';
import { Check, Shell } from '@/components/life/Shell';
import { api, create, list, remove, update, useLife, useToday, type Habit, type HabitLog, type Meal, type Task, type Workout } from '@/lib/life/client';
import { browserTimezone, dateBoundary, shiftDate } from '@/lib/utils/period';
import { ledgerMoney } from '@/lib/utils/currency';

type Spending = { amount: number | string; currency: string };

export default function TodayPage() {
  const today = useToday();
  const activity = useLife(today ? () => Promise.all([
    list<Workout>('workouts', `?from=${today}&to=${today}`), list<Habit>('habits'),
    list<HabitLog>('habit-logs', `?from=${today}&to=${today}`), list<Task>('tasks'),
    list<Meal>('meals', `?from=${today}&to=${today}`),
  ]) : null, today);
  // Keuangan dimuat terpisah: tetap tampil walau tabel aktivitas belum dibuat.
  const money = useLife(today ? () => {
    const zone = browserTimezone();
    const query = new URLSearchParams({ from: dateBoundary(today, zone), before: dateBoundary(shiftDate(today, 1), zone), kind: 'expense', limit: '500' });
    return api<{ transactions: Spending[] }>('/api/transactions?' + query).then(r => r.transactions);
  } : null, today);

  const [workouts = [], allHabits = [], logs = [], tasks = [], meals = []] = activity.data ?? [];
  const habits = allHabits.filter(h => !h.archived);
  const todayTasks = tasks.filter(t => t.due_date === today || (!t.done && (!t.due_date || t.due_date < today)));
  const doneHabits = new Set(logs.map(l => l.habit_id));
  const total = workouts.length + habits.length + todayTasks.length;
  const done = workouts.filter(w => w.status === 'done').length + habits.filter(h => doneHabits.has(h.id)).length + todayTasks.filter(t => t.done).length;
  const spent = new Map<string, number>();
  money.data?.forEach(t => spent.set(t.currency, (spent.get(t.currency) ?? 0) + Math.abs(Number(t.amount))));
  const label = today && new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(today + 'T00:00:00Z'));

  return <Shell sub={label} title="Hari ini" error={activity.error} onRetry={activity.reload}>
    <section className="hero" aria-labelledby="progress-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="progress-title" className="text-sm font-medium text-white/80">Progres hari ini</h2>
        <p className="font-serif text-3xl font-bold text-lime">{activity.data ? total ? `${done} dari ${total}` : 'Belum ada agenda' : '…'}</p>
      </div>
      <progress className="progress mt-3" max={total || 1} value={done} aria-label="Progres hari ini" />
    </section>

    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <section className="panel !border-transparent !bg-gym text-gym-ink">
          <p className="text-xs font-semibold uppercase">Latihan</p>
          {workouts.length ? workouts.map(w => <div key={w.id} className="mt-2 flex items-center justify-between gap-3">
            <div className="min-w-0"><p className="break-words font-serif text-xl font-bold">{w.name}</p>
              <p className="text-sm">{[w.scheduled_time?.slice(0, 5), `${w.workout_exercises.length} gerakan`].filter(Boolean).join(' · ')}</p></div>
            <Link className="action" href="/gym">{w.status === 'done' ? 'Lihat' : w.status === 'active' ? 'Lanjut' : 'Mulai'}</Link>
          </div>) : <div className="mt-2 flex items-center justify-between gap-3"><p>Belum ada latihan hari ini.</p><Link className="action" href="/gym">Buat</Link></div>}
        </section>

        <section className="panel" aria-labelledby="agenda-title">
          <h2 id="agenda-title" className="section-title">Agenda</h2>
          <div className="divide-y divide-line">
            {habits.map(h => <div key={h.id} className="flex"><Check label={h.name} meta="kebiasaan" disabled={activity.busy} checked={doneHabits.has(h.id)}
              onChange={checked => activity.run(() => checked ? create('habit-logs', { habit_id: h.id, log_date: today })
                : remove('habit-logs', logs.find(l => l.habit_id === h.id)!.id))} /></div>)}
            {todayTasks.map(t => <div key={t.id} className="flex"><Check label={t.title} disabled={activity.busy} checked={t.done}
              meta={t.due_date && t.due_date < today ? 'terlambat' : t.due_time?.slice(0, 5)}
              onChange={checked => activity.run(() => update('tasks', t.id, { done: checked }))} /></div>)}
          </div>
          {activity.data && !habits.length && !todayTasks.length && <p className="mt-2 text-muted">Belum ada kebiasaan atau tugas.</p>}
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" href="/routine">Atur rutin</Link>
        </section>
      </div>

      <div className="grid grid-cols-2 content-start gap-4">
        <Link href="/body" className="panel block">
          <p className="text-sm text-muted">Makan</p>
          <p className="font-serif text-2xl font-bold">{activity.data ? `${meals.length} kali` : '…'}</p>
          <p className="text-sm text-muted">{meals.some(m => m.meal_type === 'dinner') ? 'makan malam tercatat' : 'makan malam belum'}</p>
        </Link>
        <Link href="/dashboard" className="panel block">
          <p className="text-sm text-muted">Keluar hari ini</p>
          {money.error ? <p className="text-sm text-danger">Belum bisa dimuat</p>
            : !money.data ? <p className="font-serif text-2xl font-bold">…</p>
            : spent.size ? Array.from(spent).map(([currency, value]) => <p key={currency} className="break-words font-serif text-2xl font-bold tabular-nums">{ledgerMoney(value, currency)}</p>)
            : <p className="font-serif text-2xl font-bold">{ledgerMoney(0, 'IDR')}</p>}
          <p className="text-sm text-muted">{money.data ? `${money.data.length} transaksi` : ''}</p>
        </Link>
      </div>
    </div>
  </Shell>;
}

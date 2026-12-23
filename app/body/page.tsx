'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Shell } from '@/components/life/Shell';
import { create, list, remove, useLife, useToday, type BodyLog, type Meal } from '@/lib/life/client';
import { shiftDate } from '@/lib/utils/period';

const mealLabels = { breakfast: 'Sarapan', lunch: 'Makan siang', dinner: 'Makan malam', snack: 'Camilan' };
const shortDate = (value: string) => new Date(value + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function BodyPage() {
  const today = useToday();
  const { data, error, busy, run, reload } = useLife(today ? () => Promise.all([
    list<BodyLog>('body', `?from=${shiftDate(today, -180)}&to=${today}`), list<Meal>('meals', `?from=${today}&to=${today}`),
  ]) : null, today);
  const [logs = [], meals = []] = data ?? [];
  const current = logs.find(l => l.log_date === today);
  const latest = logs.find(l => l.weight_kg !== null);
  const points = logs.filter(l => l.weight_kg !== null).map(l => ({ date: shortDate(l.log_date), kg: Number(l.weight_kg) })).reverse();
  const [body, setBody] = useState({ weight: '', hours: '', minutes: '' });
  const [meal, setMeal] = useState({ meal_type: 'breakfast', description: '', eaten_at: '' });

  async function saveBody(event: React.FormEvent) {
    event.preventDefault();
    const values: Record<string, unknown> = { log_date: today };
    if (body.weight) values.weight_kg = Number(body.weight);
    if (body.hours || body.minutes) values.sleep_minutes = Number(body.hours || 0) * 60 + Number(body.minutes || 0);
    if (Object.keys(values).length > 1 && await run(() => create('body', values))) setBody({ weight: '', hours: '', minutes: '' });
  }
  const water = (change: number) => run(() => create('body', { log_date: today, water_glasses: Math.min(100, Math.max(0, (current?.water_glasses ?? 0) + change)) }));
  const sleep = current?.sleep_minutes;

  return <Shell sub="Berat, makan, tidur, dan air" title="Tubuh" error={error} onRetry={reload}>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <section className="panel">
          <div className="flex items-baseline justify-between gap-2"><h2 className="section-title">Berat badan</h2>
            <p className="font-serif text-3xl font-bold">{latest ? `${Number(latest.weight_kg).toLocaleString('id-ID')} kg` : '–'}</p></div>
          {points.length > 1 ? <div className="mt-2 h-40" aria-hidden><ResponsiveContainer><LineChart data={points} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <XAxis dataKey="date" stroke="var(--muted)" fontSize={12} /><YAxis domain={['dataMin - 1', 'dataMax + 1']} stroke="var(--muted)" fontSize={12} tickFormatter={v => Number(v).toFixed(0)} />
            <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)' }} /><Line dataKey="kg" name="Berat (kg)" stroke="var(--accent)" strokeWidth={2} />
          </LineChart></ResponsiveContainer></div> : <p className="text-sm text-muted">Grafik muncul setelah dua hari tercatat.</p>}
          <form className="mt-3 space-y-2" onSubmit={saveBody}>
            <input className="field" type="number" inputMode="decimal" step="0.1" min="1" max="500" aria-label="Berat hari ini (kg)" placeholder="Berat hari ini (kg)" value={body.weight} onChange={e => setBody({ ...body, weight: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="field" type="number" inputMode="numeric" min="0" max="23" aria-label="Tidur semalam (jam)" placeholder="Tidur: jam" value={body.hours} onChange={e => setBody({ ...body, hours: e.target.value })} />
              <input className="field" type="number" inputMode="numeric" min="0" max="59" aria-label="Tidur semalam (menit)" placeholder="menit" value={body.minutes} onChange={e => setBody({ ...body, minutes: e.target.value })} />
            </div>
            <button className="action w-full" disabled={busy || !today}>Simpan</button>
          </form>
        </section>
        <div className="grid grid-cols-2 gap-4">
          <section className="panel"><h2 className="text-sm text-muted">Tidur semalam</h2>
            <p className="font-serif text-2xl font-bold">{sleep == null ? '–' : `${Math.floor(sleep / 60)} j ${sleep % 60} m`}</p></section>
          <section className="panel"><h2 className="text-sm text-muted">Air minum</h2>
            <p className="font-serif text-2xl font-bold">{current?.water_glasses ?? 0} gelas</p>
            <div className="mt-1 flex gap-2"><button className="step-button" aria-label="Kurangi satu gelas" disabled={busy || !current?.water_glasses} onClick={() => water(-1)}>−</button>
              <button className="step-button" aria-label="Tambah satu gelas" disabled={busy || !today} onClick={() => water(1)}>+</button></div></section>
        </div>
      </div>

      <section className="panel space-y-3">
        <h2 className="section-title">Makan hari ini</h2>
        <ul className="divide-y divide-line">{meals.map(m => <li key={m.id} className="flex items-center justify-between gap-2 py-2">
          <div className="min-w-0"><p className="break-words">{m.description}</p><p className="text-sm text-muted">{[mealLabels[m.meal_type], m.eaten_at?.slice(0, 5)].filter(Boolean).join(' · ')}</p></div>
          <button className="icon-button" aria-label={'Hapus ' + m.description} disabled={busy} onClick={() => confirm(`Hapus ${m.description}?`) && run(() => remove('meals', m.id))}><Trash2 size={16} aria-hidden /></button>
        </li>)}</ul>
        {data && !meals.length && <p className="text-muted">Belum ada catatan makan hari ini.</p>}
        <form className="space-y-2" onSubmit={async e => {
          e.preventDefault();
          if (await run(() => create('meals', { ...meal, log_date: today, eaten_at: meal.eaten_at || null }))) setMeal({ ...meal, description: '', eaten_at: '' });
        }}>
          <div className="grid grid-cols-2 gap-2">
            <select className="field" aria-label="Waktu makan" value={meal.meal_type} onChange={e => setMeal({ ...meal, meal_type: e.target.value })}>
              {Object.entries(mealLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input className="field" type="time" aria-label="Jam makan" value={meal.eaten_at} onChange={e => setMeal({ ...meal, eaten_at: e.target.value })} />
          </div>
          <input className="field" aria-label="Makanan" placeholder="Makan apa?" required maxLength={200} value={meal.description} onChange={e => setMeal({ ...meal, description: e.target.value })} />
          <button className="action w-full" disabled={busy || !today}>Catat makan</button>
        </form>
      </section>
    </div>
  </Shell>;
}

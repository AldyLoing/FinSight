'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Shell } from '@/components/life/Shell';
import { create, list, remove, update, useLife, useToday, type Exercise, type Workout, type WorkoutSet } from '@/lib/life/client';
import { exerciseHistory } from '@/lib/life/stats';

const REST_SECONDS = 90;
const shortDate = (value: string) => new Date(value + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function GymPage() {
  const today = useToday();
  const { data, error, busy, run, reload } = useLife(() => list<Workout>('workouts'), 'gym');
  const workouts = data ?? [];
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [exercise, setExercise] = useState('');
  const [restUntil, setRestUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [chart, setChart] = useState('');

  useEffect(() => {
    if (!restUntil) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= restUntil) setRestUntil(0);
    }, 250);
    return () => clearInterval(timer);
  }, [restUntil]);

  const current = workouts.find(w => w.id === selected)
    ?? workouts.find(w => w.status === 'active') ?? workouts.find(w => w.workout_date === today);
  const exercises = [...(current?.workout_exercises ?? [])].sort((a, b) => a.position - b.position);
  const names = Array.from(new Set(workouts.flatMap(w => w.workout_exercises.map(e => e.name)))).sort();
  const chartName = chart || names[0] || '';
  const points = exerciseHistory(workouts, chartName).map(item => ({ date: shortDate(item.date), kg: Math.max(...item.sets.map(s => Number(s.weight_kg))) }));
  const rest = Math.max(0, Math.ceil((restUntil - now) / 1000));

  async function addWorkout(event: React.FormEvent) {
    event.preventDefault();
    if (await run(async () => {
      const item = await create('workouts', { name, workout_date: date || today, scheduled_time: time || null });
      setSelected(item.id);
    })) { setName(''); setTime(''); }
  }

  // Salin gerakan dan beban dari sesi lama sebagai rencana hari ini.
  function repeat(source: Workout) {
    return run(async () => {
      const item = await create('workouts', { name: source.name, workout_date: today });
      setSelected(item.id);
      for (const e of source.workout_exercises) {
        const copy = await create('exercises', { workout_id: item.id, name: e.name, position: e.position });
        for (const s of e.workout_sets) await create('sets', { exercise_id: copy.id, set_no: s.set_no, weight_kg: Number(s.weight_kg), reps: s.reps });
      }
    });
  }

  function addSet(e: Exercise) {
    const last = [...e.workout_sets].sort((a, b) => a.set_no - b.set_no).at(-1)
      ?? exerciseHistory(workouts, e.name, current?.id).at(-1)?.sets.at(-1);
    return run(() => create('sets', {
      exercise_id: e.id, set_no: Math.max(0, ...e.workout_sets.map(s => s.set_no)) + 1,
      weight_kg: Number(last?.weight_kg ?? 0), reps: last?.reps ?? 10,
    }));
  }

  return <Shell sub={current ? shortDate(current.workout_date) : 'Latihan'} title={current?.name ?? 'Gym'} error={error} onRetry={reload}
    action={current && <button className="action" disabled={busy} onClick={() => run(() => update('workouts', current.id, { status: current.status === 'planned' ? 'active' : current.status === 'active' ? 'done' : 'active' }))}>
      {current.status === 'planned' ? 'Mulai' : current.status === 'active' ? 'Selesai' : 'Buka lagi'}
    </button>}>
    {!data && !error && <p role="status">Memuat latihan…</p>}
    {!!rest && <section className="panel flex items-center justify-between !border-transparent !bg-gym text-gym-ink" aria-live="off">
      <div><p className="text-xs font-semibold uppercase">Istirahat</p><p className="font-serif text-4xl font-bold tabular-nums">{String(Math.floor(rest / 60)).padStart(2, '0')}:{String(rest % 60).padStart(2, '0')}</p></div>
      <button className="action" onClick={() => setRestUntil(0)}>Lewati</button>
    </section>}

    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        {exercises.map(e => {
          const last = exerciseHistory(workouts, e.name, current!.id).at(-1);
          return <section key={e.id} className="panel">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-title break-words">{e.name}</h2>
              <button className="icon-button" aria-label={'Hapus gerakan ' + e.name} disabled={busy}
                onClick={() => confirm(`Hapus ${e.name} beserta semua setnya?`) && run(() => remove('exercises', e.id))}><Trash2 size={18} aria-hidden /></button>
            </div>
            {last && <p className="text-sm text-muted">Terakhir ({shortDate(last.date)}): {last.sets.map(s => `${Number(s.weight_kg)} kg × ${s.reps}`).join(', ')}</p>}
            <div className="mt-2 divide-y divide-line">
              {[...e.workout_sets].sort((a, b) => a.set_no - b.set_no).map(s => <SetRow key={s.id} set={s} busy={busy}
                onSave={body => run(() => update('sets', s.id, body))}
                onDone={async done => { if (await run(() => update('sets', s.id, { done })) && done) { setNow(Date.now()); setRestUntil(Date.now() + REST_SECONDS * 1000); } }}
                onRemove={() => run(() => remove('sets', s.id))} />)}
            </div>
            <button className="mt-2 min-h-11 w-full rounded-xl border border-dashed border-field font-semibold" disabled={busy} onClick={() => addSet(e)}>Tambah set</button>
          </section>;
        })}
        {current && <form className="panel flex gap-2" onSubmit={async event => {
          event.preventDefault();
          if (await run(() => create('exercises', { workout_id: current.id, name: exercise, position: Math.max(0, ...exercises.map(e => e.position)) + 1 }))) setExercise('');
        }}>
          <input className="field" aria-label="Nama gerakan" placeholder="Gerakan, mis. Bench press" list="exercise-names" required maxLength={200} value={exercise} onChange={e => setExercise(e.target.value)} />
          <datalist id="exercise-names">{names.map(n => <option key={n} value={n} />)}</datalist>
          <button className="action shrink-0" disabled={busy}>Tambah</button>
        </form>}
      </div>

      <div className="space-y-4">
        <form className="panel space-y-3" onSubmit={addWorkout}>
          <h2 className="section-title">Latihan baru</h2>
          <input className="field" aria-label="Nama latihan" placeholder="mis. Push day" required maxLength={200} value={name} onChange={e => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input className="field" type="date" aria-label="Tanggal" value={date || today} onChange={e => setDate(e.target.value)} />
            <input className="field" type="time" aria-label="Jam (opsional)" value={time} onChange={e => setTime(e.target.value)} />
          </div>
          <button className="action w-full" disabled={busy || !today}>Buat latihan</button>
        </form>

        {chartName && <section className="panel">
          <h2 className="section-title">Progres beban</h2>
          <select className="field my-2" aria-label="Gerakan pada grafik" value={chartName} onChange={e => setChart(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select>
          {points.length ? <>
            <div className="h-44" aria-hidden><ResponsiveContainer><LineChart data={points} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" stroke="var(--muted)" fontSize={12} /><YAxis stroke="var(--muted)" fontSize={12} />
              <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)' }} />
              <Line dataKey="kg" name="Beban terberat (kg)" stroke="var(--accent)" strokeWidth={2} />
            </LineChart></ResponsiveContainer></div>
            <p className="text-sm text-muted">Terberat terakhir {points.at(-1)!.kg} kg ({points.at(-1)!.date}).</p>
          </> : <p className="text-muted">Grafik muncul setelah ada set yang dicentang.</p>}
        </section>}

        {!!workouts.length && <section className="panel">
          <h2 className="section-title">Riwayat</h2>
          <ul className="divide-y divide-line">{workouts.slice(0, 15).map(w => <li key={w.id} className="flex items-center gap-1 py-1">
            <button className="min-h-11 min-w-0 flex-1 text-left" aria-current={w.id === current?.id} onClick={() => setSelected(w.id)}>
              <span className="block truncate font-semibold">{w.name}</span>
              <span className="text-sm text-muted">{shortDate(w.workout_date)} · {w.status === 'done' ? 'selesai' : w.status === 'active' ? 'berjalan' : 'rencana'}</span>
            </button>
            <button className="min-h-11 px-2 text-sm font-semibold underline" disabled={busy || !today} onClick={() => repeat(w)}>Ulangi</button>
            <button className="icon-button" aria-label={'Hapus latihan ' + w.name} disabled={busy}
              onClick={() => confirm(`Hapus latihan ${w.name}?`) && run(() => remove('workouts', w.id))}><Trash2 size={18} aria-hidden /></button>
          </li>)}</ul>
        </section>}
      </div>
    </div>
  </Shell>;
}

function SetRow({ set, busy, onSave, onDone, onRemove }: {
  set: WorkoutSet; busy: boolean; onSave: (body: { weight_kg?: number; reps?: number }) => void; onDone: (done: boolean) => void; onRemove: () => void;
}) {
  const save = (key: 'weight_kg' | 'reps', input: HTMLInputElement) => {
    const value = Number(input.value);
    if (input.value === '' || !input.validity.valid) { input.value = String(Number(set[key])); return; }
    if (value !== Number(set[key])) onSave({ [key]: value });
  };
  return <div className="flex items-center gap-2 py-1.5">
    <span className="w-5 text-muted">{set.set_no}</span>
    <label className="flex min-w-0 flex-1 items-center gap-1"><input className="field !px-2 text-center" type="number" inputMode="decimal" min={0} max={2000} step="0.25"
      key={'w' + set.weight_kg} defaultValue={Number(set.weight_kg)} onBlur={e => save('weight_kg', e.target)} /><span className="text-sm">kg</span></label>
    <label className="flex min-w-0 flex-1 items-center gap-1"><input className="field !px-2 text-center" type="number" inputMode="numeric" min={0} max={1000} step="1"
      key={'r' + set.reps} defaultValue={set.reps} onBlur={e => save('reps', e.target)} /><span className="text-sm">rep</span></label>
    <input type="checkbox" className="h-7 w-7 shrink-0 accent-[var(--accent)]" aria-label={`Set ${set.set_no} selesai`} checked={set.done} onChange={e => onDone(e.target.checked)} />
    <button className="icon-button" aria-label={'Hapus set ' + set.set_no} disabled={busy} onClick={onRemove}><Trash2 size={16} aria-hidden /></button>
  </div>;
}

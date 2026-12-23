'use client';

import { useCallback, useEffect, useState } from 'react';
import { browserTimezone, calendarDate } from '@/lib/utils/period';

export type WorkoutSet = { id: string; set_no: number; weight_kg: number; reps: number; done: boolean };
export type Exercise = { id: string; name: string; position: number; workout_sets: WorkoutSet[] };
export type Workout = { id: string; name: string; workout_date: string; scheduled_time: string | null; status: 'planned' | 'active' | 'done'; duration_min: number | null; workout_exercises: Exercise[] };
export type Habit = { id: string; name: string; archived: boolean };
export type HabitLog = { id: string; habit_id: string; log_date: string };
export type Task = { id: string; title: string; due_date: string | null; due_time: string | null; done: boolean };
export type BodyLog = { id: string; log_date: string; weight_kg: number | null; sleep_minutes: number | null; water_glasses: number | null };
export type Meal = { id: string; log_date: string; meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack'; description: string; eaten_at: string | null };

export async function api<T = unknown>(url: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method, cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Koneksi gagal. Periksa jaringan lalu coba lagi.');
  }
  if (response.status === 401) throw new Error('Sesi berakhir. Masuk kembali.');
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(response.status === 503 && data?.error ? data.error : 'Permintaan belum berhasil. Coba lagi.');
  return data as T;
}

export const list = <T,>(resource: string, query = '') => api<{ items: T[] }>('/api/life/' + resource + query).then(r => r.items);
export const create = <T = { id: string },>(resource: string, body: unknown) => api<{ item: T }>('/api/life/' + resource, 'POST', body).then(r => r.item);
export const update = (resource: string, id: string, body: unknown) => api('/api/life/' + resource + '/' + id, 'PUT', body);
export const remove = (resource: string, id: string) => api('/api/life/' + resource + '/' + id, 'DELETE');

/** Tanggal lokal pengguna (YYYY-MM-DD); kosong sampai komponen terpasang. */
export function useToday() {
  const [today, setToday] = useState('');
  useEffect(() => {
    const tick = () => setToday(calendarDate(new Date(), browserTimezone()));
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}

/** Muat data, dan jalankan perubahan satu per satu lalu muat ulang. */
export function useLife<T>(loader: (() => Promise<T>) | null, key: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!loader) return;
    let active = true;
    loader().then(value => { if (active) { setData(value); setError(''); } })
      .catch(e => { if (active) setError((e as Error).message); });
    return () => { active = false; };
    // loader dibuat ulang tiap render; key menentukan kapan data dimuat lagi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, revision]);

  const reload = useCallback(() => { setError(''); setRevision(v => v + 1); }, []);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setRevision(v => v + 1);
      return true;
    } catch (e) {
      setError((e as Error).message);
      setRevision(v => v + 1);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { data, error, busy, run, reload };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { exerciseHistory, streak } from '../lib/life/stats';
import { resources } from '../lib/life/resources';

test('Hari beruntun tetap dihitung bila hari ini belum dicentang', () => {
  assert.equal(streak(new Set(['2026-12-21', '2026-12-22']), '2026-12-23'), 2);
  assert.equal(streak(new Set(['2026-11-30', '2026-12-01']), '2026-12-01'), 2);
  assert.equal(streak(new Set(['2026-12-20']), '2026-12-23'), 0);
});

test('Riwayat gerakan hanya memakai set yang selesai', () => {
  const set = { set_no: 1, reps: 8, done: true, weight_kg: 40 };
  const sessions = [
    { id: 'b', workout_date: '2026-12-10', workout_exercises: [{ name: 'Bench Press', workout_sets: [set, { ...set, set_no: 2, done: false }] }] },
    { id: 'a', workout_date: '2026-12-01', workout_exercises: [{ name: 'bench press ', workout_sets: [set] }] },
  ];
  const history = exerciseHistory(sessions, 'Bench press');
  assert.deepEqual(history.map(h => [h.date, h.sets.length]), [['2026-12-01', 1], ['2026-12-10', 1]]);
  assert.equal(exerciseHistory(sessions, 'Bench press', 'b').length, 1);
});

test('Validasi menolak tanggal palsu, angka negatif, dan user_id kiriman klien', () => {
  assert.equal(resources.tasks.create.safeParse({ title: 'x', due_date: '2026-02-30' }).success, false);
  assert.equal(resources.sets.create.partial().safeParse({ weight_kg: -1 }).success, false);
  assert.deepEqual(resources.habits.create.parse({ name: 'Baca', user_id: 'lain' }), { name: 'Baca' });
});

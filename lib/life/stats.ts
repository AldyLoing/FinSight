import { shiftDate } from '../utils/period';

/** Jumlah hari beruntun sampai hari ini (atau kemarin bila hari ini belum dicentang). */
export function streak(dates: Set<string>, today: string) {
  let day = dates.has(today) ? today : shiftDate(today, -1);
  let count = 0;
  while (dates.has(day)) { count++; day = shiftDate(day, -1); }
  return count;
}

type Session = { id: string; workout_date: string; workout_exercises: { name: string; workout_sets: { weight_kg: number; reps: number; done: boolean; set_no: number }[] }[] };

/** Set yang selesai per tanggal untuk satu gerakan, urut dari yang terlama. */
export function exerciseHistory(workouts: Session[], name: string, excludeId?: string) {
  const key = name.trim().toLowerCase();
  return workouts.filter(w => w.id !== excludeId).map(w => ({
    date: w.workout_date,
    sets: w.workout_exercises.filter(e => e.name.trim().toLowerCase() === key)
      .flatMap(e => e.workout_sets).filter(s => s.done).sort((a, b) => a.set_no - b.set_no),
  })).filter(item => item.sets.length).sort((a, b) => a.date.localeCompare(b.date));
}

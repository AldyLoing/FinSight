import { z } from 'zod';

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}, { message: 'Invalid date' });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/);
const name = z.string().trim().min(1).max(200);

export interface Resource {
  table: string;
  create: z.AnyZodObject;
  select?: string;
  order: [string, boolean][];
  dateColumn?: string;
  onConflict?: string;
}

export const resources: Record<string, Resource> = {
  workouts: {
    table: 'workouts', dateColumn: 'workout_date',
    select: '*, workout_exercises(*, workout_sets(*))',
    order: [['workout_date', false], ['created_at', false]],
    create: z.object({
      name, workout_date: date, scheduled_time: time.nullish(),
      duration_min: z.number().int().min(0).max(1440).nullish(),
      status: z.enum(['planned', 'active', 'done']).optional(),
      notes: z.string().max(2000).nullish(),
    }),
  },
  exercises: {
    table: 'workout_exercises', order: [['position', true]],
    create: z.object({ workout_id: uuid, name, position: z.number().int().min(0).optional() }),
  },
  sets: {
    table: 'workout_sets', order: [['set_no', true]],
    create: z.object({
      exercise_id: uuid, set_no: z.number().int().min(1).max(100),
      weight_kg: z.number().min(0).max(2000), reps: z.number().int().min(0).max(1000),
      done: z.boolean().optional(),
    }),
  },
  habits: {
    table: 'habits', order: [['created_at', true]],
    create: z.object({ name, archived: z.boolean().optional() }),
  },
  'habit-logs': {
    table: 'habit_logs', dateColumn: 'log_date', order: [['log_date', false]], onConflict: 'habit_id,log_date',
    create: z.object({ habit_id: uuid, log_date: date }),
  },
  tasks: {
    table: 'tasks', order: [['done', true], ['due_date', true], ['due_time', true]],
    create: z.object({ title: name, due_date: date.nullish(), due_time: time.nullish(), done: z.boolean().optional() }),
  },
  body: {
    table: 'body_logs', dateColumn: 'log_date', order: [['log_date', false]], onConflict: 'user_id,log_date',
    create: z.object({
      log_date: date,
      weight_kg: z.number().positive().max(500).nullish(),
      sleep_minutes: z.number().int().min(0).max(1440).nullish(),
      water_glasses: z.number().int().min(0).max(100).nullish(),
    }),
  },
  meals: {
    table: 'meal_logs', dateColumn: 'log_date', order: [['log_date', false], ['eaten_at', true]],
    create: z.object({
      log_date: date, meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
      description: name, eaten_at: time.nullish(),
    }),
  },
};

export const listQuery = z.object({ from: date.optional(), to: date.optional() });

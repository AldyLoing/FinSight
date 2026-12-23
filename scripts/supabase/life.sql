-- FinSight · tabel aktivitas (gym, kebiasaan, tugas, tubuh, makan).
-- HANYA MENAMBAH: tidak ada tabel keuangan yang diubah atau dihapus.
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan ulang.
begin;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  workout_date date not null,
  scheduled_time time,
  duration_min int check (duration_min between 0 and 1440),
  status text not null default 'planned' check (status in ('planned', 'active', 'done')),
  notes text,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- Kunci asing gabungan (parent_id, user_id): baris anak tidak bisa menempel ke data pengguna lain.
create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid not null,
  name text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);

create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null,
  set_no int not null check (set_no > 0),
  weight_kg numeric(6,2) not null default 0 check (weight_kg >= 0),
  reps int not null default 0 check (reps >= 0),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  unique (habit_id, log_date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  due_date date,
  due_time time,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.body_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5,2) check (weight_kg > 0),
  sleep_minutes int check (sleep_minutes between 0 and 1440),
  water_glasses int check (water_glasses between 0 and 100),
  unique (user_id, log_date)
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  description text not null,
  eaten_at time,
  created_at timestamptz not null default now()
);

create index if not exists idx_workouts_user_date on public.workouts (user_id, workout_date);
create index if not exists idx_workout_exercises_workout on public.workout_exercises (workout_id);
create index if not exists idx_workout_sets_exercise on public.workout_sets (exercise_id);
create index if not exists idx_habit_logs_user_date on public.habit_logs (user_id, log_date);
create index if not exists idx_tasks_user_due on public.tasks (user_id, done, due_date);
create index if not exists idx_meal_logs_user_date on public.meal_logs (user_id, log_date);

do $$
declare t text;
begin
  foreach t in array array['workouts','workout_exercises','workout_sets','habits','habit_logs','tasks','body_logs','meal_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

commit;

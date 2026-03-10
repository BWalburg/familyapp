-- Walburg Home – Supabase Schema
-- Führe dieses SQL im Supabase SQL Editor aus.

-- Rotation-Perioden (Mi–Di)
create table if not exists public.rotation_periods (
  id uuid primary key default gen_random_uuid(),
  period_number int not null,
  rot_start_week int not null default 1,
  created_at timestamptz default now(),
  unique (period_number)
);

-- Haushaltsaufgaben (weekly, daily, school)
create table if not exists public.tasks (
  id text primary key,
  title text not null,
  area text not null,
  type text not null check (type in ('weekly','daily','school')),
  assignee text not null,
  due text not null,
  day_of_week int,
  status text not null default 'open' check (status in ('open','inprogress','submitted','approved','rejected')),
  photo text,
  photo_url text,
  priority text default 'medium',
  submitted_at timestamptz,
  rejected_reason text,
  rot_idx int,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Spezialaufgaben
create table if not exists public.special_tasks (
  id text primary key,
  title text not null,
  area text not null,
  assignee text not null,
  due text,
  status text not null default 'open',
  photo_url text,
  created_by text,
  created_at_ms bigint,
  time_limit_hours int,
  submitted_at timestamptz,
  rejected_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Gamification State pro Kind
create table if not exists public.game_state (
  user_id text primary key,
  xp int not null default 0,
  streak int not null default 0,
  last_active text not null,
  updated_at timestamptz default now()
);

-- Walburg Home Einträge
create table if not exists public.walburg_entries (
  id text primary key,
  text text not null,
  category text not null,
  author text not null,
  author_color text,
  author_avatar text,
  created_at text,
  created_at_ts timestamptz default now()
);

-- Rotation Scores (für historische Wochen)
create table if not exists public.rotation_scores (
  id uuid primary key default gen_random_uuid(),
  rot_idx int not null,
  user_id text not null,
  xp int default 0,
  tasks int default 0,
  special int default 0,
  streak int default 0,
  updated_at timestamptz default now(),
  unique (rot_idx, user_id)
);

-- RLS: Öffentlicher Lese- und Schreibzugriff (für Familien-App ohne Auth)
alter table public.tasks enable row level security;
alter table public.special_tasks enable row level security;
alter table public.game_state enable row level security;
alter table public.walburg_entries enable row level security;
alter table public.rotation_scores enable row level security;

create policy "Allow all for tasks" on public.tasks for all using (true) with check (true);
create policy "Allow all for special_tasks" on public.special_tasks for all using (true) with check (true);
create policy "Allow all for game_state" on public.game_state for all using (true) with check (true);
create policy "Allow all for walburg_entries" on public.walburg_entries for all using (true) with check (true);
create policy "Allow all for rotation_scores" on public.rotation_scores for all using (true) with check (true);

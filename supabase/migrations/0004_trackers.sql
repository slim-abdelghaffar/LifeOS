-- LIFE OS — custom trackers (water, weight, sleep, steps, screen time, savings, anything).
-- Run in Supabase → SQL Editor after 0001–0003.

create table if not exists public.trackers (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  name text not null,
  icon text,
  color text,
  unit text,
  kind text default 'sum' check (kind in ('sum','last')),   -- sum = daily total, last = measurement
  goal numeric,
  goal_dir text default 'min' check (goal_dir in ('min','max')), -- at least / at most
  step numeric default 1,
  pinned boolean default false,
  active boolean default true,
  sort int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.tracker_entries (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  tracker_id text not null,
  date date not null,
  value numeric not null,
  note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

select public.lifeos_setup_table(t) from unnest(array['trackers','tracker_entries']) as t;

grant select, insert, update, delete on public.trackers, public.tracker_entries to authenticated;
revoke all on public.trackers, public.tracker_entries from anon;

-- LIFE OS — initial schema (phase 1)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- Conventions (shared by every synced table, used by the client sync engine):
--   user_id            owner, always auth.uid()
--   id                 text id generated on the device (works offline)
--   updated_at         set by the device, used for last-write-wins
--   server_updated_at  set by the server on every write, used to pull changes
--   deleted            soft delete, so deletions sync between devices

create extension if not exists pgcrypto;

create or replace function public.touch_server_updated_at()
returns trigger language plpgsql as $$
begin
  new.server_updated_at := now();
  return new;
end $$;

-- Helper: one call creates a synced table with policies and trigger.
create or replace function public.lifeos_setup_table(t text)
returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', t);

  -- Owner-only access.
  execute format('drop policy if exists owner_all on public.%I', t);
  execute format($p$create policy owner_all on public.%I for all to authenticated
                   using (user_id = (select auth.uid()))
                   with check (user_id = (select auth.uid()))$p$, t);

  -- If the user has a verified 2FA factor, require a 2FA (aal2) session.
  execute format('drop policy if exists require_mfa on public.%I', t);
  execute format($p$create policy require_mfa on public.%I as restrictive for all to authenticated
                   using (
                     array[(select auth.jwt()->>'aal')] <@ (
                       select case when count(id) > 0 then array['aal2'] else array['aal1','aal2'] end
                       from auth.mfa_factors
                       where user_id = (select auth.uid()) and status = 'verified'
                     )
                   )$p$, t);

  execute format('drop trigger if exists touch on public.%I', t);
  execute format('create trigger touch before insert or update on public.%I
                  for each row execute function public.touch_server_updated_at()', t);
  execute format('create index if not exists %I on public.%I (user_id, server_updated_at)',
                 t || '_sync_idx', t);
end $$;

-- ───────────────────────── tables ─────────────────────────

create table if not exists public.profile (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  display_name text,
  locale text default 'ar',
  theme text default 'light',
  timezone text default 'Africa/Tunis',
  currency text default 'TND',
  city text default 'Ezzahra',
  lat double precision default 36.7436,
  lng double precision default 10.3083,
  prayer_offsets jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.habits (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  name text not null,
  description text,
  category text default 'general',
  icon text,
  color text,
  kind text default 'check' check (kind in ('check','count','duration')),
  target numeric default 1,
  unit text,
  frequency text default 'daily' check (frequency in ('daily','weekdays','weekly')),
  days jsonb default '[]'::jsonb,         -- weekdays 0=Sun..6=Sat when frequency='weekdays'
  weekly_target int default 3,            -- when frequency='weekly'
  reminder_time text,                     -- 'HH:MM'
  difficulty int default 2,
  start_date date default current_date,
  active boolean default true,
  sort int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.habit_logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                       -- '<habit_id>_<YYYY-MM-DD>' (deterministic: no duplicates across devices)
  habit_id text not null,
  date date not null,
  value numeric default 0,
  done boolean default false,
  note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.tasks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  title text not null,
  notes text,
  date date,                              -- null = inbox / someday
  time text,                              -- 'HH:MM'
  duration_min int,
  priority int default 2 check (priority between 1 and 3),  -- 1 high, 2 normal, 3 low
  category text,
  goal_id text,
  done boolean default false,
  done_at timestamptz,
  postponed int default 0,
  sort double precision default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.goals (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  title text not null,
  description text,
  category text default 'personal',
  horizon text default 'quarter' check (horizon in ('year','quarter','month','week','project')),
  start_date date default current_date,
  target_date date,
  priority int default 2,
  status text default 'active' check (status in ('active','paused','done','dropped')),
  progress_mode text default 'auto' check (progress_mode in ('auto','manual')),
  progress numeric default 0,
  habit_ids jsonb default '[]'::jsonb,
  notes text,
  sort int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.milestones (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  goal_id text not null,
  title text not null,
  done boolean default false,
  due_date date,
  sort int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

create table if not exists public.captures (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  text text not null,
  kind text default 'note',
  processed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

-- One row per day: intention (morning) + review (evening)
create table if not exists public.days (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                       -- 'YYYY-MM-DD'
  intention text,
  mood int,
  energy int,
  wins text,
  gratitude text,
  lesson text,
  reviewed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);

select public.lifeos_setup_table(t) from unnest(array[
  'profile','habits','habit_logs','tasks','goals','milestones','captures','days'
]) as t;

-- Permanent account deletion (called from Settings). Deletes the auth user;
-- every table cascades.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

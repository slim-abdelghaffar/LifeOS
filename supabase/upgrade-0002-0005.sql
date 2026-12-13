-- LIFE OS — tout ce qui suit 0001, en un seul bloc (0002 → 0005).
-- Supabase → SQL Editor → New query → coller TOUT → Run. Sans risque si déjà exécuté.

-- ===================== 0002_grants =====================
-- LIFE OS — table privileges
-- This project does not grant table access by default. Signed-in users get access;
-- Row Level Security (0001) then limits every row to its owner. Anonymous visitors get nothing.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profile, public.habits, public.habit_logs, public.tasks,
  public.goals, public.milestones, public.captures, public.days
to authenticated;

revoke all on
  public.profile, public.habits, public.habit_logs, public.tasks,
  public.goals, public.milestones, public.captures, public.days
from anon;

-- ===================== 0003_adhkar =====================
-- LIFE OS — daily adhkar progress (item id -> repetitions), stored with the day.
alter table public.days add column if not exists adhkar jsonb default '{}'::jsonb;

-- ===================== 0004_trackers =====================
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

-- ===================== 0005_reminders =====================
-- LIFE OS — reminders (Web Push).
-- Run in Supabase → SQL Editor after 0001–0004.

-- Notification settings live in the profile; per-task reminder in tasks.
alter table public.profile add column if not exists notif jsonb default '{}'::jsonb;
alter table public.tasks add column if not exists remind_min int;   -- null = default, -1 = no reminder

-- One row per device that accepted notifications.
create table if not exists public.push_subscriptions (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                 -- hash of the endpoint
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  server_updated_at timestamptz default now(),
  deleted boolean default false,
  primary key (user_id, id)
);
select public.lifeos_setup_table('push_subscriptions');
grant select, insert, update, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;

-- Sent reminders: prevents duplicates and gives a history. Written by the server only.
create table if not exists public.reminder_log (
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  title text,
  body text,
  sent_at timestamptz default now(),
  primary key (user_id, key)
);
alter table public.reminder_log enable row level security;
drop policy if exists owner_read on public.reminder_log;
create policy owner_read on public.reminder_log for select to authenticated using (user_id = (select auth.uid()));
grant select on public.reminder_log to authenticated;
revoke all on public.reminder_log from anon;
create index if not exists reminder_log_recent on public.reminder_log (user_id, sent_at desc);

-- Scheduler (the cron job itself is created in the setup step, with your secret).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ===================== Vérification =====================
-- Doit afficher 12 tables avec "DELETE, INSERT, SELECT, UPDATE" (sauf reminder_log : "SELECT" seulement, normal).
select table_name, string_agg(privilege_type, ', ' order by privilege_type) as droits
from information_schema.role_table_grants
where grantee = 'authenticated' and table_schema = 'public'
  and table_name in ('profile','habits','habit_logs','tasks','goals','milestones','captures','days',
                     'trackers','tracker_entries','push_subscriptions','reminder_log')
group by table_name order by table_name;

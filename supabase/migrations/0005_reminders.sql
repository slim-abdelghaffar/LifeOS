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

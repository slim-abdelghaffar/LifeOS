-- LIFE OS — daily adhkar progress (item id -> repetitions), stored with the day.
alter table public.days add column if not exists adhkar jsonb default '{}'::jsonb;

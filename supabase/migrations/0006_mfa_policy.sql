-- LIFE OS — 2FA rule that does not need direct access to auth.mfa_factors.
-- Fixes "403 Forbidden" on every table when the signed-in role cannot read auth.mfa_factors.
-- Safe to run several times. Supabase → SQL Editor → New query → paste all → Run.

-- True when the session is 2FA-verified (aal2), or when the user has no verified 2FA factor yet.
create or replace function public.lifeos_mfa_ok()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
      )
$$;
revoke all on function public.lifeos_mfa_ok() from public, anon;
grant execute on function public.lifeos_mfa_ok() to authenticated;

-- Same helper as 0001, now using lifeos_mfa_ok().
create or replace function public.lifeos_setup_table(t text)
returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', t);

  execute format('drop policy if exists owner_all on public.%I', t);
  execute format($p$create policy owner_all on public.%I for all to authenticated
                   using (user_id = (select auth.uid()))
                   with check (user_id = (select auth.uid()))$p$, t);

  execute format('drop policy if exists require_mfa on public.%I', t);
  execute format($p$create policy require_mfa on public.%I as restrictive for all to authenticated
                   using ((select public.lifeos_mfa_ok()))$p$, t);

  execute format('drop trigger if exists touch on public.%I', t);
  execute format('create trigger touch before insert or update on public.%I
                  for each row execute function public.touch_server_updated_at()', t);
  execute format('create index if not exists %I on public.%I (user_id, server_updated_at)',
                 t || '_sync_idx', t);
end $$;

select public.lifeos_setup_table(t) from unnest(array[
  'profile','habits','habit_logs','tasks','goals','milestones','captures','days',
  'trackers','tracker_entries','push_subscriptions'
]) as t;

-- Table access for signed-in users (repeat of 0002/0004/0005, harmless).
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profile, public.habits, public.habit_logs, public.tasks, public.goals, public.milestones,
  public.captures, public.days, public.trackers, public.tracker_entries, public.push_subscriptions
to authenticated;
grant select on public.reminder_log to authenticated;

-- Check: 11 rows, column "ok" = true everywhere.
select tablename, count(*) filter (where policyname in ('owner_all','require_mfa')) = 2 as ok
from pg_policies
where schemaname = 'public'
  and tablename in ('profile','habits','habit_logs','tasks','goals','milestones','captures','days',
                    'trackers','tracker_entries','push_subscriptions')
group by tablename order by tablename;

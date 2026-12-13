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

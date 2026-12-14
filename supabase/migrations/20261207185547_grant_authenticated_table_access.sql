-- Fix (found in T3.1): signed-in users could not read or write any table.
-- This Supabase project doesn't grant table privileges on new public tables
-- to the API roles automatically, so `authenticated` had none, and every
-- request failed with "permission denied" before RLS was even checked.
-- Grant exactly the four actions the RLS policies cover. RLS still limits
-- every row to its owner; `anon` keeps no access.
-- See DESIGN.md → "Database schema".

grant select, insert, update, delete
  on public.custom_exercises,
     public.variations,
     public.templates,
     public.workouts,
     public.active_workouts
  to authenticated;

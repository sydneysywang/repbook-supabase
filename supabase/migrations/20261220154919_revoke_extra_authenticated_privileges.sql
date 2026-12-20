-- Security audit: `authenticated` should hold only the four actions the RLS
-- policies cover (select / insert / update / delete, granted in
-- 20261207185547). If the database's default privileges ever gave the API
-- roles ALL on new tables (Supabase's classic default, and the local stack's),
-- `authenticated` would also hold TRUNCATE, which RLS doesn't apply to, so a
-- signed-in user could empty a table for every user. Remove the extras
-- explicitly. Revoking a privilege that isn't held is a no-op.
-- See DESIGN.md → "Database schema".

revoke truncate, references, trigger
  on public.custom_exercises,
     public.variations,
     public.templates,
     public.workouts,
     public.active_workouts
  from authenticated;

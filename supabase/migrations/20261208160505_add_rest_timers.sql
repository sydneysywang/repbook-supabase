-- Rest timers (task T7.1). See DESIGN.md → "Database schema".
-- Each template and saved workout has a default rest between sets, in whole
-- seconds (0 = no timer, at most 10 minutes). Existing rows get 90.
-- Per-exercise overrides live in the `exercises` JSON ("restSeconds").

alter table public.templates
  add column default_rest_seconds integer not null default 90
    constraint templates_default_rest_seconds_check
      check (default_rest_seconds between 0 and 600);

alter table public.workouts
  add column default_rest_seconds integer not null default 90
    constraint workouts_default_rest_seconds_check
      check (default_rest_seconds between 0 and 600);

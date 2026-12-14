-- Repbook core schema (task T1.1).
-- Five tables, each owned by one user and protected by row level security.
-- See DESIGN.md → "Database schema".

-- ─────────────────────────────────────────────────────────────
-- custom_exercises: exercises a user adds on top of the built-ins
-- ─────────────────────────────────────────────────────────────
create table public.custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  muscle_group text not null check (
    muscle_group in ('Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core')
  ),
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index custom_exercises_user_id_idx on public.custom_exercises (user_id);

-- ─────────────────────────────────────────────────────────────
-- variations: a user's version of one exercise (e.g. a gym's machine)
-- exercise_id is a built-in slug ("builtin:…") or a custom exercise uuid.
-- ─────────────────────────────────────────────────────────────
create table public.variations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id text not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index variations_user_id_idx on public.variations (user_id);

-- ─────────────────────────────────────────────────────────────
-- templates: reusable workout plans (max 20 per user)
-- ─────────────────────────────────────────────────────────────
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  exercises jsonb not null default '[]'::jsonb check (jsonb_typeof(exercises) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index templates_user_id_idx on public.templates (user_id);
create unique index templates_user_id_lower_name_key on public.templates (user_id, lower(name));

-- Reject a 21st template for the same user.
create function public.enforce_template_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serialise concurrent inserts for the same user so two can't both pass the count.
  perform pg_advisory_xact_lock(hashtext('templates:' || new.user_id::text));

  if (select count(*) from public.templates where user_id = new.user_id) >= 20 then
    raise exception 'Template limit reached: you can have at most 20 templates.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger templates_limit
  before insert on public.templates
  for each row execute function public.enforce_template_limit();

-- ─────────────────────────────────────────────────────────────
-- workouts: finished workouts (only ticked sets are stored)
-- ─────────────────────────────────────────────────────────────
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  template_id uuid references public.templates (id) on delete set null,
  exercises jsonb not null default '[]'::jsonb check (jsonb_typeof(exercises) = 'array'),
  created_at timestamptz not null default now(),
  constraint workouts_finished_after_started check (finished_at >= started_at)
);

create index workouts_user_id_idx on public.workouts (user_id);
create index workouts_template_id_idx on public.workouts (template_id);

-- ─────────────────────────────────────────────────────────────
-- active_workouts: the one workout in progress per user
-- ─────────────────────────────────────────────────────────────
create table public.active_workouts (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The primary key is the index on user_id.

-- ─────────────────────────────────────────────────────────────
-- Row level security: each row is visible only to its owner.
-- Policies for `authenticated` only; `anon` gets nothing.
-- ─────────────────────────────────────────────────────────────
alter table public.custom_exercises enable row level security;
alter table public.variations       enable row level security;
alter table public.templates        enable row level security;
alter table public.workouts         enable row level security;
alter table public.active_workouts  enable row level security;

revoke all on public.custom_exercises, public.variations, public.templates,
              public.workouts, public.active_workouts from anon;

-- custom_exercises
create policy "Users can read their own custom exercises"
  on public.custom_exercises for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can add their own custom exercises"
  on public.custom_exercises for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can update their own custom exercises"
  on public.custom_exercises for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can delete their own custom exercises"
  on public.custom_exercises for delete to authenticated
  using (user_id = (select auth.uid()));

-- variations
create policy "Users can read their own variations"
  on public.variations for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can add their own variations"
  on public.variations for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can update their own variations"
  on public.variations for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can delete their own variations"
  on public.variations for delete to authenticated
  using (user_id = (select auth.uid()));

-- templates
create policy "Users can read their own templates"
  on public.templates for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can add their own templates"
  on public.templates for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can update their own templates"
  on public.templates for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can delete their own templates"
  on public.templates for delete to authenticated
  using (user_id = (select auth.uid()));

-- workouts
create policy "Users can read their own workouts"
  on public.workouts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can add their own workouts"
  on public.workouts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can update their own workouts"
  on public.workouts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can delete their own workouts"
  on public.workouts for delete to authenticated
  using (user_id = (select auth.uid()));

-- active_workouts
create policy "Users can read their own active workout"
  on public.active_workouts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can add their own active workout"
  on public.active_workouts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can update their own active workout"
  on public.active_workouts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can delete their own active workout"
  on public.active_workouts for delete to authenticated
  using (user_id = (select auth.uid()));

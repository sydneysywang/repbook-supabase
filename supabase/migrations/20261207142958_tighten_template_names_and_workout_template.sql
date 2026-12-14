-- Review fixes for the core schema (PR #2).
-- See DESIGN.md → "Database schema".

-- ─────────────────────────────────────────────────────────────
-- 1. Template names are unique per user ignoring case AND extra spaces.
--    "Push", " push " and "Leg  Day" / "Leg Day" now count as the same name.
-- ─────────────────────────────────────────────────────────────
drop index public.templates_user_id_lower_name_key;

create unique index templates_user_id_normalized_name_key
  on public.templates (user_id, lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

-- ─────────────────────────────────────────────────────────────
-- 2. A workout can only point at one of its owner's own templates.
--    Foreign key checks ignore RLS, so the plain FK on template_id let a
--    workout reference another user's template. A composite FK on
--    (template_id, user_id) ties the template to the same user. Deleting the
--    template still clears only template_id (the workout is kept).
-- ─────────────────────────────────────────────────────────────
alter table public.templates
  add constraint templates_id_user_id_key unique (id, user_id);

alter table public.workouts
  drop constraint workouts_template_id_fkey;

alter table public.workouts
  add constraint workouts_template_id_user_id_fkey
  foreign key (template_id, user_id)
  references public.templates (id, user_id)
  on delete set null (template_id);

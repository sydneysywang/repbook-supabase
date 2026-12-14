-- Review fix (PR #2): name rules ignore ALL whitespace at the ends, not just
-- spaces. btrim(name) only trims spaces, so a name that was just a tab passed
-- the 1–60 check, and "Push" / E'\tPush' got different unique-index keys.
-- See DESIGN.md → "Database schema".

-- regexp_replace(name, '^\s+|\s+$', '', 'g') trims every whitespace
-- character (spaces, tabs, newlines) at both ends. Written inline rather than
-- as a function, so nothing new is exposed through the API.

-- ─────────────────────────────────────────────────────────────
-- 1. Names: 1–60 characters after trimming all whitespace.
-- ─────────────────────────────────────────────────────────────
alter table public.custom_exercises
  drop constraint custom_exercises_name_check,
  add constraint custom_exercises_name_check
    check (char_length(regexp_replace(name, '^\s+|\s+$', '', 'g')) between 1 and 60);

alter table public.variations
  drop constraint variations_name_check,
  add constraint variations_name_check
    check (char_length(regexp_replace(name, '^\s+|\s+$', '', 'g')) between 1 and 60);

alter table public.templates
  drop constraint templates_name_check,
  add constraint templates_name_check
    check (char_length(regexp_replace(name, '^\s+|\s+$', '', 'g')) between 1 and 60);

-- ─────────────────────────────────────────────────────────────
-- 2. Template names unique per user ignoring case, whitespace at the ends
--    and repeated whitespace inside.
-- ─────────────────────────────────────────────────────────────
drop index public.templates_user_id_normalized_name_key;

create unique index templates_user_id_normalized_name_key
  on public.templates (
    user_id,
    lower(regexp_replace(regexp_replace(name, '^\s+|\s+$', '', 'g'), '\s+', ' ', 'g'))
  );

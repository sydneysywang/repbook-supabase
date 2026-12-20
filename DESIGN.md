# Repbook design

How Repbook looks and how it's put together. Rules for working in the repo are in [`AGENTS.md`](AGENTS.md); the build plan is in [`docs/features.md`](docs/features.md).

## Visual design: "Warm glow"

Energetic but calm, not a "gym bro" app. The look: a peach page, a soft orange → purple glow and a light film grain.

### Colour tokens

CSS variables in `app/globals.css` (`:root` and `.dark`), mapped to Tailwind colours in `tailwind.config.ts`. The shadcn tokens (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--ring`…) are set to these values so `components/ui/*` match without restyling each one.

| Token | Light | Dark |
|---|---|---|
| background | peach-pink `#F3D8C7` | plum-black `#16111A` |
| surface (cards, inputs, dialogs) | `#F8E6DA` | `#1F1824` |
| ink (text) | `#111111` | `#F4E6DC` |
| muted text | `#6A5650` | ink at ~60% |
| rule lines / borders | ink at ~15% | ink at ~15% |
| primary button | ink fill, cream text | inverted: light fill, dark text |
| ticked set tint | orange at ~12% | orange at ~18% |

Glow colours (both modes; ~half opacity in dark): orange `#F07A3A`, coral red `#E5484D`, magenta `#C2509B`, purple `#8E63C4`, periwinkle `#6F86C8`.

- **Text never depends on the glow for contrast:** ink sits on peach/plum, never on the glow.
- Light and dark follow the system setting (`next-themes`, `defaultTheme="system"`). No theme switcher in the UI.

### Texture and glow

- **Background wash:** faint orange in the bottom-left and purple in the bottom-right of the page (fixed, on `body`).
- **Grain:** one fixed `div.grain` in the root layout, an inline SVG `feTurbulence` noise as a CSS background, `mix-blend-mode: overlay`, ~50% opacity (~30% in dark). Decorative: `aria-hidden`, `pointer-events-none`. No image files.
- **Page glow:** a soft blurred orange → coral → magenta → purple → periwinkle blob (layered `radial-gradient`s + `blur`, about 44rem × 20rem) at the top of each page, behind the title. Keep it this size: bigger feels too much. Decorative only.
- **Glow orb (big moments):** a full-screen centred orb (coral core → magenta → purple with a periwinkle crescent; plum → black in dark mode) behind a short message. Used on the "Workout saved" screen (compact size, so the template choice stays on screen) and on About (compact, behind the wordmark and tagline, so the longer text below sits on the plain page).

### Type

- **Space Grotesk** via `next/font/google` for everything (replaces the starter's Geist); Geist Mono only where monospace is needed.
- Page titles large, bold, tight tracking (e.g. "Ready to train?"). Numbers (weight, reps, counts, timer) use `tabular-nums`.
- Wordmark: lowercase **"repbook."** with the full stop in orange.

### Shapes, lines, icons

- Thin 1px rule lines between sections instead of heavy cards.
- **Primary buttons:** square corners (≤4px radius), ink fill, cream text, with a → arrow. **Secondary:** 1px outline. Tap targets at least 44px.
- Icons: `lucide-react`, thin strokes. The ✱ asterisk is a recurring accent (section headings, empty states).
- **Empty states:** ✱ + a short bold line + one muted helper line, left-aligned, not boxed.

### App shell

- **Phone:** header with the wordmark and an ⓘ icon (opens About). A floating **bottom dock** with tabs **Home, Workout, History, Templates** (icon + label): page-peach background at ~85% opacity with a backdrop blur and faint ink border in light mode, lifted plum `#271D2E` in dark mode; ≤4px corners; a warm glow shadow. The active tab gets a glow-gradient strip on top and a soft orange/purple bloom; others are muted. While a workout is running: a "Workout in progress · Resume" bar inside the dock above the tabs, and an orange dot on the Workout tab (thin ink ring in light mode).
- **Laptop:** the same tabs plus About on the right of a top bar, sitting straight on the page (no box), strip on the bottom edge of the active tab; a matching floating resume bar. Content sits in a centred column (~640px).
- **Back:** every page that isn't a main tab shows an outlined "← Back" button above the title (rendered by the app shell), and so does `/workout` while a workout runs (going back leaves it running). It returns to the main tab the user last came from (Home → past workout → Back = Home; History → past workout → Back = History), never browser history; a page opened directly goes to its own section's tab.

### Screens added in Sprint 2

- **Login / sign-up / forgot password** (`/auth/*`): the starter's forms restyled in Warm glow: wordmark, page glow, one column, surface-coloured inputs, a primary button. Sign-up asks for email, password (at least 8 characters) and repeat password; errors appear under the form in plain words ("Passwords don't match", "That email is already registered"). After sign-up: a "Check your email" screen explaining the confirmation link.
- **Sign out:** on About and in the laptop top bar. Signs out this device only; other devices stay signed in.
- **Rest timer bar:** started from the active workout, shown on every signed-in page so it keeps counting while the user looks elsewhere; pinned above the dock (phone) or at the bottom of the column (laptop), and above the "Workout in progress" bar when that shows: big `tabular-nums` countdown "1:24", a thin glow-gradient progress line that shrinks, **+15s** and **Skip** buttons. At zero: the line pulses once and the text says "Rest done"; a minute later the bar hides. Default rest control at the top of the workout ("Rest 1:30"); a per-exercise override in each exercise's ⋯ menu, shown as a small "Rest 2:00" label when set.
- **Reorder:** ↑/↓ icon buttons in each exercise header (first can't go up, last can't go down), labelled "Move <exercise> up/down" for screen readers.
- **Weekly chart** (top of History): 12 bars, one per week (Monday start), oldest on the left, this week highlighted with the glow gradient, others in muted ink; the count above each bar, short week labels below ("3 Nov"). Inline SVG, scales to the column width. A text summary for screen readers ("Workouts per week, last 12 weeks: …"). With no workouts it's replaced by the empty state.

## Architecture

```
Browser ──► proxy.ts (refreshes the Supabase session cookie, optimistic redirects)
        ──► app/(app)/layout.tsx  ─ requireUser() on the server (getClaims) ─► /auth/login if signed out
                │
                └─ <StoreProvider> (client) ─ loads the user's rows once via lib/db.ts
                       ├─ pages + components read data and call actions
                       └─ actions: validate (lib/validation.ts) → update state → save (lib/db.ts)
                                   → on error: roll back + show a message
Supabase Postgres ◄── RLS: each row is visible only to its owner (user_id = auth.uid())
```

- **Auth:** cookie sessions via `@supabase/ssr` (starter setup). The server checks the user with `getClaims()`, which verifies the JWT signature. The proxy only redirects early; it isn't the security boundary. RLS is the final guard: even a bug in the app can't read another user's rows.
- **Data loading:** the store loads everything the user owns after sign-in (a few hundred rows at most for this persona), so screens switch instantly. Writes go straight to Supabase from the browser with the user's session; RLS checks them. Active-workout edits not yet saved are also kept in `localStorage` (per user, `lib/workout-backup.ts`) and restored on the next load if the database row hasn't changed meanwhile, so signing in again after a session timeout doesn't lose them.
- **Built-in exercises** stay in code: they're the same for everyone and never change at runtime.

## Database schema

Must match `supabase/migrations/`. Update this section in the same commit as every migration.

_Status: **live**. Built from the files in `supabase/migrations/` (first created in task T1.1), all pushed to the Supabase project._

All tables: `user_id uuid not null default auth.uid() references auth.users (id) on delete cascade`, an index on `user_id`, RLS on, and four policies (select / insert / update / delete) for `authenticated` with `user_id = (select auth.uid())`. `authenticated` is granted `select, insert, update, delete` on each table (the project doesn't grant table privileges to the API roles automatically, so every new table needs this grant in its migration), and nothing more: `truncate`, `references` and `trigger` are explicitly revoked from `authenticated` (RLS doesn't cover `truncate`). `anon` has no access (no policies, and its table privileges are revoked, so a signed-out request gets "permission denied"). `created_at timestamptz not null default now()`. Names are `not null` and 1–60 characters after trimming all whitespace (spaces, tabs, newlines) at both ends: `char_length(regexp_replace(name, '^\s+|\s+$', '', 'g')) between 1 and 60`.

| Table | Columns | Rules |
|---|---|---|
| `custom_exercises` | `id uuid pk default gen_random_uuid()`, `name text`, `muscle_group text`, `deleted boolean not null default false` | `muscle_group` in the 7 groups (Chest, Back, Shoulders, Arms, Legs, Glutes, Core); name 1–60 chars |
| `variations` | `id uuid pk default gen_random_uuid()`, `exercise_id text not null` (built-in slug or custom exercise uuid), `name text`, `deleted boolean not null default false` | name 1–60 chars |
| `templates` | `id uuid pk default gen_random_uuid()`, `name text`, `default_rest_seconds integer not null default 90`, `exercises jsonb not null default '[]'`, `updated_at timestamptz not null default now()`, `last_used_at timestamptz null` | name 1–60 chars; `default_rest_seconds` between 0 and 600 (0 = no timer); unique index `templates_user_id_normalized_name_key` on `(user_id, lower(regexp_replace(regexp_replace(name, '^\s+|\s+$', '', 'g'), '\s+', ' ', 'g')))` (ignores case, whitespace at the ends and repeated whitespace inside); unique `(id, user_id)` for the workouts FK; `exercises` is a JSON array; trigger `templates_limit` (`enforce_template_limit()`) rejects a 21st template per user |
| `workouts` | `id uuid pk default gen_random_uuid()`, `started_at timestamptz not null`, `finished_at timestamptz not null`, `template_id uuid null` (indexed), composite FK `(template_id, user_id)` → `templates (id, user_id)` `on delete set null (template_id)`, so a workout can only point at its owner's template, `default_rest_seconds integer not null default 90`, `exercises jsonb not null default '[]'` | `finished_at >= started_at`; `default_rest_seconds` between 0 and 600 (0 = no timer); `exercises` is a JSON array |
| `active_workouts` | `user_id uuid pk`, `data jsonb not null`, `updated_at timestamptz not null default now()` | one row per user = the workout in progress (the primary key is the `user_id` index) |

Uniqueness of custom exercise and variation names (close matches count: case, accents, punctuation, spacing, word order and a plural "s" are ignored; soft-deleted rows aside) is checked in `lib/validation.ts` (`namesMatch`: the words sorted, or in order with no spaces, so "Lat Pull Down" = "Lat Pulldown"), not by the database. `updated_at` is set by the app on each save. On `active_workouts` it's also the row's version: the app updates or deletes the row only while it still has the `updated_at` it last read (and starts a workout with a plain insert, which fails if one is already running). A tab or device that's out of date finds out instead of overwriting, or bringing back, a workout that changed or ended elsewhere. It then shows the database's version and says so (only its own Finish still goes through), so one device's newer sets are never overwritten by another's older copy. A finished workout keeps one id per active workout and is saved with an upsert, so tapping Finish again after a save whose answer was lost never stores it twice. On `templates`, edits are versioned the same way: a save only goes through while the row still has the `updated_at` the screen last saw saved (marking a template used doesn't check or change it). If the template changed in another tab or on another device, the screen shows its latest version and puts the user's edits back in the form, on top of it (each field the user changed keeps their value), to check and save again. When a browser tab is shown again, templates, custom exercises and variations are read again, except items with unsaved edits or a save still running.

`exercises` JSON shape (templates and workouts; array order = display order; `restSeconds` = the exercise's rest override in whole seconds, 0–600, `null` = use the row's `default_rest_seconds`; rows saved before T7.1 have no `restSeconds`, read as `null`):

```jsonc
[{ "id": "uuid", "exerciseId": "builtin:hip-thrust-machine", "variationId": "uuid | null", // variationId: workouts only
   "restSeconds": 120, // or null
   "sets": [{ "id": "uuid", "reps": 10, "weight": 60 }] }]
```

`active_workouts.data` JSON shape (the workout in progress; weight and reps are kept as typed text, so a half-typed "62." survives a reload, and are parsed when the workout is finished; `done` = the set's tick; `rest` = the running rest countdown (task T7.2) as its end time and full length in seconds, `+15s` included, or `null`; it's never copied into the saved workout):

```jsonc
{ "startedAt": "2026-12-08T18:04:00.000Z", "templateId": "uuid | null", "defaultRestSeconds": 90,
  "exercises": [{ "id": "uuid", "exerciseId": "builtin:hip-thrust-machine", "variationId": "uuid | null", "restSeconds": null,
                  "sets": [{ "id": "uuid", "weight": "60", "reps": "10", "done": true }] }],
  "rest": { "endsAt": "2026-12-08T18:12:30.000Z", "seconds": 90 } }
```

Rest settings (task T7.1, migration `add_rest_timers`) are copied template → workout when a workout starts, and workout → template when it's saved as or updated into a template. The app rejects rest values outside 0–600 before saving, and reads a missing or invalid one in the JSON as the default (`defaultRestSeconds` 90, `restSeconds` `null`).

### Why JSONB for exercises and sets

A workout is always read and saved as a whole, so one row with a JSON array means one atomic write (no half-saved workouts), the array order is the exercise order (reordering needs no extra column), and the shape matches the TypeScript types. The trade-off: the database can't enforce foreign keys inside the JSON (a deleted variation id may remain, which is what soft delete wants anyway), and SQL analytics on sets would need `jsonb` functions. The weekly chart only needs `workouts.started_at`, so that's fine for now.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repbook

Repbook is a calm, simple workout logger. It's a practice project for the Turing College **"Building with AI"** course (Sprint 2). It's built feature by feature: each task in its own Claude Code session on the feature's branch, then a separate milestone-check session, then one PR for the feature. The task list lives in [`docs/features.md`](docs/features.md). Product and visual design live in [`DESIGN.md`](DESIGN.md).

**Persona:** a busy professional, beginner to intermediate, who trains 2–3 times a week, often at different gyms. They want to log sets quickly, see what they lifted last time and rest the right amount between sets.

## How to work in this repo

- **One task per session.** Work only on the task the user names from `docs/features.md` (e.g. "T3.2"). Read its acceptance criteria first. Create its branch from an up-to-date `main` (`git switch main && git pull && git switch -c <branch>`; later tasks of the same feature reuse its branch). When done: run `npm run lint`, `npm run build` and `npm test`, tick the task in `docs/features.md`, commit, push the feature branch as a backup (`git push -u origin <branch>`), then **stop**: list what the user should check in the browser. Don't open a PR after a task.
- **GitHub issues:** a session can work on one named issue instead of a task (e.g. "Fix issue #6"), on its own `fix/<number>-<short-name>` branch, or on its group's branch if [Issue fix order](docs/features.md#issue-fix-order) puts it in a PR group (all issues of a group share one branch and one PR). Follow "How to fix a GitHub issue" in `docs/features.md`; there's no separate milestone check.
- **Code review:** run the `ai-code-reviewer` agent after the automated checks pass and before the browser check: once per feature branch, in its milestone check; once per issue, in its session (the whole branch for an ungrouped issue, only that issue's commits for an issue in a PR group). Confirm each finding is real, fix Critical and Warning, list Suggestions for the user, then repeat the automated checks. Skip it for docs-only branches.
- **Milestone checks** run in their own session on the feature branch after its last task, **before** the PR: follow the "Milestone check" steps in `docs/features.md`. Failures are fixed on the same branch.
- **One PR per feature, issue group or ungrouped issue**, opened only after its milestone check (feature) or "Done when" lists (issue, or every issue of the group) pass. **Never open a PR until the user has checked it in the browser and explicitly says to**; then open it with `gh pr create`. The user merges.
- **Ask before adding any library.** Already approved: everything in `package.json` (the Next.js + Supabase starter's set plus the `supabase` CLI).
- `.npmrc` sets `min-release-age=7`: npm won't install versions published less than 7 days ago. That's why `next` is pinned to 16.4.6.
- Develop locally: `npm run dev` at http://localhost:3000.
- **Deployed on Vercel** (project `repbook-supabase`, linked to this GitHub repo): every merge to `main` deploys to production at https://repbook-supabase.vercel.app; every pushed branch gets a preview deployment (behind Vercel Authentication). Previews and production use the same Supabase project. The app needs only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel; never add the Supabase secret/service-role key, JWT secret or database password there.
- Before finishing any task or issue: `npm run lint`, `npm run build` and `npm test` pass.
- Git history: the repo starts with the starter's "Initial commit from Create Next App", then the Session 0 setup commit (docs, versions, Supabase CLI). Those two were force-pushed once to the course repo; from then on `main` only changes through merged PRs. Never force-push `main`.

## Tech

- Next.js 16 (App Router, `cacheComponents: true`), React 19, TypeScript.
- Tailwind CSS 3 with the starter's shadcn/ui pieces in `components/ui/`, `lucide-react` icons, `next-themes` (light/dark follows the system).
- Vitest unit tests for pure functions: `lib/*.test.ts`, run with `npm test` (`vitest.config.ts` has the `@/` alias).
- Supabase: Postgres + Auth via `@supabase/ssr` and `@supabase/supabase-js`; `supabase` CLI for migrations.
- Read the relevant guide in `node_modules/next/dist/docs/` before using a Next.js API you're unsure of (see the block at the top). Useful: `01-app/02-guides/authentication-with-cache-components.md`, `01-app/01-getting-started/16-proxy.md`.

## Supabase rules

### Connecting

- Env vars in `.env.local` (git-ignored; template in `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Values: Supabase dashboard → the project → **Connect** (or **Project Settings → API Keys**). Never commit keys; never use the secret/service-role key in this app.
- CLI: `npx supabase login` (the user runs it: it opens a browser), `npx supabase link --project-ref <ref>` (asks for the database password), `npx supabase db push --remote` to apply migrations. The CLI (v3.4+) targets a local database unless given `--remote`, and from Claude it refuses to change the hosted project without consent: ask the user, who may run the push themselves. Check with `npx supabase migration list --remote`.

### Migrations: every database change is a file

- **Every change to the database structure** (new table, column, index, constraint, trigger, function, RLS policy) is a new file in `supabase/migrations/`, made with `npx supabase migration new <snake_case_name>` and applied with `npx supabase db push --remote`. Each new table also needs `grant select, insert, update, delete … to authenticated` in its migration (the project doesn't grant it automatically), and nothing more: also `revoke truncate, references, trigger … from authenticated` (RLS doesn't cover `truncate`). Never change the schema in the dashboard; never edit a migration that has been pushed (write a new one).
- In the same commit, update the **Database schema** section of `DESIGN.md` so it matches.

### Access rules (RLS)

- Every table has `user_id uuid not null default auth.uid() references auth.users (id) on delete cascade`, an index on `user_id`, and **RLS enabled**.
- Policies are for the `authenticated` role only, one per action, with `using` / `with check` `(user_id = (select auth.uid()))`. The `anon` role gets no access.
- Inserts don't send `user_id`; the default fills it.

### Where Supabase is called

- Clients come from the starter: `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server), `lib/supabase/proxy.ts` + root `proxy.ts` (session refresh).
- **Data:** every table read/write goes through `lib/db.ts`. Pages and components never query tables directly.
- **Auth:** the starter's auth forms (`components/*-form.tsx`, browser client) and `lib/auth.ts` (server helpers). Server code checks the user with `supabase.auth.getClaims()` (verifies the JWT), **never `getSession()`**.

## Auth

- Email + password through Supabase Auth only. Never store or handle passwords ourselves.
- Public pages: everything under `/auth/*` (`login`, `sign-up`, `sign-up-success`, `forgot-password`, `update-password`, `confirm`, `error`) and the not-found page. Everything else requires a signed-in user.
- App pages live in the `app/(app)/` route group. Its layout calls `requireUser()` from `lib/auth.ts` inside `<Suspense>` (with Cache Components, reading cookies outside a Suspense boundary is a build error); that's the real check. `proxy.ts` only does optimistic redirects: signed out → `/auth/login`; signed in on login/sign-up → `/`.
- After sign-out, go to `/auth/login`. The confirmation email link lands on `/auth/confirm`, which signs the user in and goes to `/`.

## Product rules

### Exercises and variations

- About 40 **built-in exercises** live in code (`lib/exercise-library.ts`), never in the database, grouped by muscle group (Chest, Back, Shoulders, Arms, Legs, Glutes, Core). Equipment types are separate exercises, e.g. "Bench Press (Barbell)", "Bench Press (Dumbbell)", "Chest Press Machine". Ids are stable text slugs: `builtin:bench-press-barbell`.
- Users can add **custom exercises** (name + muscle group), and rename or delete them. Built-ins can't be changed.
- A **variation** belongs to one exercise and is user-made, usually a specific machine at one gym (Hip Thrust Machine → "Glute Drive", "Booty Builder"). None are pre-filled. Templates list exercises only; the variation is picked during the workout.
- Deleting a custom exercise or variation is a **soft delete**: hidden from pickers, past workouts keep showing its name. Renaming updates the name everywhere, including past workouts (workouts store ids, not names).
- Names are unique per user, and close matches count as taken: case, accents, punctuation, spacing, word order and a plural "s" are ignored ("bench press barbell" = "Bench Press (Barbell)", "pullups" = "Pull-up"). Custom exercises among the user's exercises (including built-ins), variations within one exercise. The message names the existing match.

### Sets

- A set records **weight** (kg, decimals allowed; 0 = bodyweight) and **reps** (whole number ≥ 1). Rows show weight first, then reps. Inputs use number keypads (`inputMode="decimal"` / `"numeric"`).
- **Add set** copies the previous set's numbers.
- **Ticking:** in the active workout each set has a ✓ button at the end of its row. A set can only be ticked once it has weight and reps; clearing either un-ticks it. Ticked rows get a light orange tint and lose their remove ✕. The tick only exists on the active workout; saved workouts and templates don't store it.
- Ticking a set starts the **rest timer** (see below).

### Templates

- Maximum **20** per user. The list shows "x / 20".
- A template can't be saved (new, edited or overwritten from a workout) if its name is empty, the name is taken (ignoring case), it has no exercises, or **any set is missing weight or reps**. The message says exactly what to fix and the problem set is outlined.
- A template stores its exercises in order, their sets (weight + reps) and rest times. Never variations.
- Create, view, edit, clone ("<name> (copy)", numbered if taken) and delete.

### Active workout

- One at a time per user, stored in the database, so it survives a reload and shows up on another device.
- Start blank, or from a template (copies exercises, sets and rest times; nothing ticked).
- While it's running and the user is on another page: a slim "Workout in progress · Resume" bar above the tabs and a dot on the Workout tab.
- Each exercise shows a **"Last time"** hint: the sets from the newest saved workout with the same exercise **and** the same variation (no variation only matches no variation).
- Exercises can be **reordered** with ↑/↓ buttons (also in template and past-workout editing).
- **Discard** asks first.

### Rest timer

- Each workout (and template) has a **default rest** (seconds, 0–600, starts at 90). Any exercise can **override** it; an empty override means "use the default".
- Ticking a set starts a countdown with the exercise's rest (override, else default). A timer bar shows time left, **+15s** and **Skip**. Ticking another set restarts it. It's based on an end timestamp, so it survives a reload. At zero: a visual cue and a short vibration where the browser supports it. A rest of 0 means no timer.
- The timer itself isn't saved with the finished workout; the rest settings are.

### Finishing a workout

- **Only ticked sets are saved.** Unticked sets are left out and the finish confirmation says how many. At least one ticked set is needed; exercises with no ticked sets are dropped.
- **Started blank:** offer an optional "Save as template" (asks for a name; template rules and the 20 limit apply).
- **Started from a template:** offer "Update '<template name>'", "Save as new template", or "Don't change templates". If that template was deleted meanwhile, offer only "Save as new template".
- Saving a workout to a template copies exercises, order, sets and rest times, never variations.
- Starting a workout from a template marks it as used (Home lists templates most recently used first).

### History and Home

- **History:** past workouts newest first: date, duration, number of exercises, number of sets, total volume (Σ weight × reps). Above the list: a **workouts per week** bar chart for the last 12 weeks.
- **Past workout detail** (`/history/[id]`): every exercise, variation and set; edit in place (exercises, variations, sets, order; every set needs weight and reps; date and times aren't editable) and delete (asks first). History, Home and the chart update straight away.
- **Home:** big "Start workout" (or "Resume"), up to 3 templates as one-tap starts (most recently used first, then most recently created) with an "All templates" link, this week's and this month's workout counts, and the last workout.
- **Weeks start on Monday**, in the user's local time.

### Pages

| Address | Purpose |
|---|---|
| `/` | Home |
| `/workout` | The active workout, or a start screen (start blank + templates) when none is running |
| `/history` | Weekly chart + past workouts |
| `/history/[id]` | One past workout: view, edit, delete |
| `/templates` | Template list "x / 20": create, clone, delete, start |
| `/templates/new`, `/templates/[id]`, `/templates/[id]/edit` | Create, view, edit a template |
| `/about` | What Repbook is, where data is stored (Supabase, tied to your account), sign out |
| `/auth/*` | Login, sign-up, sign-up success, forgot/update password, email confirm, auth error |
| Unknown address or id | Friendly "not found" message with a link home |

- No blank screens: every list has a readable empty state (✱ + a short bold line + one muted helper line), e.g. "No workouts yet — start your first one".
- Loading and save errors are visible: a short loading state while data loads, and a clear message (not a silent failure) if a save fails; the change is rolled back.
- Pages with unsaved edits (template form, past-workout edit) ask "Discard your changes?" (Discard / Keep editing) before leaving by any in-app link or Sign out: switching tabs, Back, Cancel, About, Sign out. A reload or closing the tab gets the browser's own prompt. The active workout never asks "Discard your changes?": it keeps running across tabs. **Exception:** a reload or closing the tab gets the browser's own prompt while the active workout has edits not yet saved to the database (the ~600 ms after typing, or while saves are failing), so logged sets aren't lost; once saved, it never prompts.
- Browser tab title: "Repbook".

## Code structure

| Path | What |
|---|---|
| `app/(app)/` | Signed-in pages; layout = `requireUser()` + app shell + store provider |
| `app/auth/` | Starter auth pages (restyled), `confirm/route.ts` |
| `lib/supabase/` | Starter Supabase clients (don't edit except proxy redirect rules) |
| `lib/auth.ts` | `getCurrentUser()`, `requireUser()` (server) |
| `lib/db.ts` | All table reads/writes; maps snake_case rows ↔ types in `lib/types.ts` |
| `lib/types.ts` | Exercise, Variation, SetEntry, WorkoutExercise, Workout, Template, ActiveWorkout |
| `lib/exercise-library.ts` | Built-in exercises |
| `lib/store.tsx` | Client context: loads the user's data once, exposes data + actions; actions validate, update the screen straight away, save through `lib/db.ts`, and roll back with an error message if the save fails |
| `lib/validation.ts` | Template rules, name rules, 20 limit, finish rules |
| `lib/drafts.tsx` | Unsaved edit drafts, held in the signed-in layout (survive browser back/forward, which can't be guarded, and dropped hidden pages); editor draft ↔ type conversions |
| `lib/workout-backup.ts` | Per-user `localStorage` copy of active-workout edits not yet saved; restored on load if the database row hasn't moved |
| `lib/summary.ts` | Duration, set count, volume, week/month counts, "last time", weekly chart data |
| `components/` | App shell, ExerciseEditor (shared by active workout, template edit, past-workout edit), pickers, SetRow, RestTimer, WeeklyChart, dialogs, empty state; `components/ui/` = shadcn |
| `supabase/migrations/` | Every schema change |

- Dynamic route params are runtime data with Cache Components: detail pages are client components that read the id with `useParams`.

### Hidden pages keep their state (Cache Components)

Leaving a page doesn't unmount it: Next.js hides it with React `<Activity>` (up to 3 pages) and shows it again with the same state when the user comes back; hiding runs effect cleanups. Guide: `01-app/02-guides/preserving-ui-state.md`. Decide this for every piece of page state:

- **Never lose the user's work.** Content being edited (active workout, template form, past-workout edit) is never cleared when its page is hidden: don't reset drafts in hide cleanups. The active workout keeps everything when the user switches tabs and comes back. Edit forms (template, past workout) ask "Discard your changes?" before any in-app navigation or Sign out, tab switches included, the same as Back and Cancel; only Discard ends the draft.
- **Don't rely on hiding to keep data.** A hidden page can be dropped (more than 3 pages, reload). The active workout lives in the store and is saved to `active_workouts`; edit forms are protected by the "Discard your changes?" guard, and their drafts live in `lib/drafts.tsx` (so browser back/forward, which can't be guarded, doesn't lose them).
- **Reset short-lived UI when hidden**, in a `useLayoutEffect` cleanup: "saving…"/"signing out…" states, open dialogs and ⋯ menus, error messages, typed passwords (see `components/logout-button.tsx`).
- **End a draft when it's done.** After Save or a confirmed Discard, reset the form, so coming back shows the saved data, not the old draft.
- **Never show stale data.** A hidden form with no unsaved edits takes the latest saved data from the store when shown again (e.g. after the template was updated from a finished workout).
- Ids: `crypto.randomUUID()` (client) or `gen_random_uuid()` (database default).

## Verification checklist

Milestone checks run the parts that exist so far; the final check runs all of it. Test at phone width (browser dev tools device mode) and laptop width, in light and dark mode.

- `npm run lint`, `npm run build` and `npm test` pass; `npm run dev` serves the app at localhost:3000.
- **Auth:** sign up a new account on `/auth/sign-up`, confirm, sign out, sign in. Signed out, `/`, `/history` and `/templates` land on `/auth/login`. Signed in, `/auth/login` goes to `/`.
- **Isolation:** a second account sees none of the first account's templates, workouts, custom exercises or variations.
- **Empty states:** a brand-new account sees a readable message on every page. `/nope`, `/history/fake-id` and `/templates/fake-id` show the friendly not-found message.
- **Templates:** a missing weight is blocked with a clear message; fixing it saves. With 20 templates a 21st is blocked. Duplicate names are blocked. Clone, edit and delete persist across a reload.
- **Workout:** start blank, add an exercise and a new variation "Glute Drive", log sets, tick some, reload mid-workout (still there, ticks included), finish (unticked sets left out) and save as a template. Start from a template, change sets, finish and update it; repeat and save as new.
- **Last time:** differs between "Glute Drive" and "Booty Builder". Renaming a variation shows the new name in past workouts; deleting it keeps the name there and removes it from the picker.
- **History:** editing and deleting a past workout updates the list, Home counts and the chart.
- **Reorder:** moved exercises keep their order after a reload in the active workout, a template and a past workout.
- **Rest timer:** the override beats the default; the countdown survives a reload; +15s and Skip work; rest settings are saved on templates and copied into workouts.
- **Chart:** weekly counts match the history list; weeks start on Monday; readable at both widths and in both themes.
- **Migrations:** every table, column and policy in the dashboard has a file in `supabase/migrations/`, and DESIGN.md's schema section matches.

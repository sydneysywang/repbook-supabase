# Repbook: features and tasks

The build plan. Each **task** is built in its own Claude Code session on the feature's branch; when all its tasks are done, the **feature** gets a **milestone check** in its own session, and only then one PR for the whole feature. Rules for every session are in [`AGENTS.md`](../AGENTS.md); look and data design in [`DESIGN.md`](../DESIGN.md).

Status: `[ ]` not started · `[~]` in progress · `[x]` done (task committed on the feature branch; milestone passed). Milestones record the date and result.

## How to run a task session

1. Start a fresh Claude Code session in the repo folder.
2. Prompt: **"Build task T<n.m> from docs/features.md."**
3. Claude reads AGENTS.md, DESIGN.md and the task, switches to the feature's branch (creating it from an up-to-date `main` for the feature's first task), builds the task, checks every acceptance criterion (AC), runs `npm run lint`, `npm run build` and `npm test`, ticks the task here, commits, pushes the feature branch as a backup, and lists what to check in the browser. It does **not** open a PR.
4. You check the change in the browser. The next task of the feature continues on the same branch.

## How to run a milestone check

1. Fresh session on the feature branch, after all of the feature's tasks are done and committed. First merge the latest `main` into it (merge, not rebase, since the branch is already pushed): `git switch main && git pull && git switch - && git merge main`.
2. Prompt: **"Run milestone check M<n> from docs/features.md."**
3. Claude runs the automated checks: `npm run lint`, `npm run build` and `npm test`.
4. Claude runs the `ai-code-reviewer` agent on the whole branch and confirms each finding is real. It fixes the Critical and Warning ones, repeats step 3, commits the fixes, and lists the Suggestions for you to decide. (Docs-only branches skip this.)
5. Claude starts `npm run dev` and walks through the feature's ACs **plus** the AGENTS.md verification items for every earlier feature (regression check) at phone and laptop width, light and dark.
6. It records the result under the milestone below (date, pass/fail, review outcome, anything found) and commits and pushes it on the feature branch. Failures are fixed on the same branch, then the milestone is re-checked.
7. Once the milestone passes and you've checked it in the browser, tell Claude to open the feature's PR (one PR per feature, including the milestone result; it never opens one before you say so).
8. You review and merge the PR on GitHub (or ask Claude to merge it with `gh pr merge` once you've reviewed it).

## How to fix a GitHub issue

One issue per session, with no separate milestone session. Take the first unticked issue in [Issue fix order](#issue-fix-order). Prompt: **"Fix issue #<number>."**

An ungrouped issue gets its own `fix/<number>-<short-name>` branch and PR. Issues in a **PR group** (a group line in [Issue fix order](#issue-fix-order) names the branch) share that branch and one PR, the same way a feature's tasks do.

1. **Build:** in a fresh session, Claude reads the issue and gets its branch: for an ungrouped issue or the first issue of a group, it creates the branch from an up-to-date `main`; later issues of a group reuse the group's branch (`git switch <branch> && git pull`). It builds the fix, ticks the issue in [Issue fix order](#issue-fix-order) and commits it.
2. **Automated checks:** `npm run lint`, `npm run build` and `npm test`.
3. **Review:** Claude runs the `ai-code-reviewer` agent on the whole branch; for an issue in a PR group, only on this issue's commits (`git diff <last commit before this issue>..HEAD`), since the earlier issues were already reviewed. (Docs-only branches skip this.)
4. **Fix the findings:** Claude confirms each finding is real, fixes the Critical and Warning ones, and lists the Suggestions for you to decide. It repeats step 2, commits, and pushes the branch as a backup.
5. **Check it works:** Claude goes through the issue's "Done when" list and fixes anything that fails on the same branch. After any fix, it repeats step 2, commits and pushes, then checks again. Once everything passes and the working tree is clean, it stops and lists what to check in the browser.
   - **Ungrouped issue, or the last issue of a group:** it also asks you to confirm before it opens a PR. For the last issue of a group, it first re-checks the "Done when" list of **every** issue in the group (a later fix can break an earlier one).
   - **Any other issue of a group:** it stops there, without asking about a PR. The next issue of the group starts in a fresh session.
6. **PR:** if your check finds a problem, Claude fixes it and repeats step 5 before asking again. Once you've checked it and say so, Claude opens the PR with one `Closes #<number>` line per issue in the description (GitHub only closes issues that each have their own keyword). CI runs on it once issue #7 adds it. You review and merge.

---

## F1 Sign-up page + database schema

Branch: `feature/signup-and-schema` (README links to this feature's merged PR).

- [x] **T1.1 Connect Supabase and create the schema**
  - You: create a new Supabase project; copy `.env.example` to `.env.local` and fill in the Project URL and publishable key (dashboard → **Connect**); run `npx supabase login`; in **Authentication → URL Configuration** set Site URL to `http://localhost:3000`.
  - Claude: `npx supabase link --project-ref <ref>`; `npx supabase migration new create_core_schema` with the five tables, constraints, 20-template trigger, `user_id` indexes and RLS policies from DESIGN.md; `npx supabase db push`; mark the DESIGN.md schema section as live.
  - AC:
    - `supabase/migrations/<timestamp>_create_core_schema.sql` is in the repo and pushed (`npx supabase migration list` shows it local and remote).
    - Dashboard → Table Editor shows the five tables, each with RLS enabled and four `authenticated` policies.
    - A signed-out request with the publishable key returns no rows from every table, and an insert is rejected.
    - DESIGN.md schema section matches the migration.

- [x] **T1.2 Self-service sign-up, login and sign-out**
  - Move the starter home page out; create the `app/(app)/` route group with a layout that calls `requireUser()` (`lib/auth.ts`, `getClaims()`) inside `<Suspense>`, and a placeholder Home showing "Signed in as <email>" + Sign out.
  - Proxy: signed out → `/auth/login` for the app pages (`/`, `/workout`, `/history`, `/templates`, `/about` and below; unknown addresses reach the not-found page); signed in on `/auth/login` or `/auth/sign-up` → `/`.
  - Sign-up form: email, password (≥ 8 chars, checked before sending), repeat password; friendly errors (mismatch, too short, already registered, network); after sign-up → "Check your email"; confirmation link → `/auth/confirm` → `/`. Fix the starter's redirect targets (`/protected` → `/`).
  - Remove the starter's tutorial, deploy button, hero and `/protected` pages. Tab title "Repbook".
  - AC:
    - A new user signs up at `/auth/sign-up`, gets a confirmation email, clicks it and lands on `/` signed in.
    - Mismatched or short passwords and an already-used email show clear messages and don't create an account.
    - Sign out → `/auth/login`; sign back in → `/`.
    - Signed out, visiting `/` or `/history` lands on `/auth/login`; signed in, `/auth/login` redirects to `/`.
    - Forgot password sends a reset email and `/auth/update-password` sets a new one.
    - `npm run lint` and `npm run build` pass.

- [x] **M1 Milestone check: sign-up + schema.** Result: **pass** (2026-12-07).
  - Automated: lint and build pass; all 3 migrations local and remote; live DB has RLS on all five tables with four `authenticated` policies each, the name checks, normalized template-name index, same-owner workouts→templates FK, `templates_limit` trigger and `user_id` indexes, matching DESIGN.md; signed-out reads and inserts are refused on every table; signed out, `/`, `/history`, `/templates`, `/about` → `/auth/login`; `/auth/*` pages public; tab title "Repbook".
  - Browser (phone + laptop, light + dark): sign-up with email confirmation → `/`; mismatched, short and already-registered errors; sign out → `/auth/login`, sign in → `/`; signed in, `/auth/login` → `/`; forgot password → new password works, reused link shows "expired".
  - Notes: PR #2 review fixes changed the proxy so only app pages redirect when signed out (unknown addresses reach the public not-found page, per AGENTS.md); `/nope` shows Next's default 404 until T2.2 adds the friendly one.

## F2 Look and app shell

Branch: `feature/app-shell`

- [x] **T2.1 Warm glow theme**
  - Tokens in `app/globals.css` + `tailwind.config.ts` (shadcn tokens mapped, light/dark per DESIGN.md), Space Grotesk, background wash, grain, `Glow`, `GlowOrb`, `Wordmark`; restyle `components/ui/button` (square, arrow on primary), inputs and cards; remove the theme switcher (system theme only); restyle the `/auth/*` pages.
  - AC: auth pages and Home placeholder match the palette in DESIGN.md in light and dark; text contrast never relies on the glow; no new libraries.

- [x] **T2.2 App shell and empty pages**
  - Phone header + ⓘ, bottom dock with 4 tabs, laptop top bar with About + Sign out, Back button rules, `/about` (with GlowOrb and Sign out), `app/not-found.tsx` + `NotFoundMessage`, `EmptyState`; placeholder pages for Workout, History, Templates with their empty states.
  - AC: every tab reachable at phone and laptop width; the active tab is highlighted; Back from `/about` returns to the last main tab; `/nope` shows the friendly not-found with a link home; every placeholder page has a readable empty state.

- [x] **M2 Milestone check: look and shell.** Result: **pass** (2026-12-07).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; signed out, `/`, `/workout`, `/history`, `/templates`, `/about` and `/history/x` → `/auth/login`; `/auth/login`, `/auth/sign-up`, `/auth/forgot-password`, `/auth/error` public (200); `/nope` → 404 with the friendly "Nothing here" + "Go home"; tab title "Repbook". F1 regression: all 3 migrations local and remote; signed-out reads refused on all five tables.
  - Code review against the ACs: four tabs in the phone dock and laptop top bar, active tab marked (`aria-current` + glow strip, section-aware so `/history/<id>` lights History); Back on `/about` returns to the last main tab (Home when opened directly); not-found has its own public frame; Workout, History, Templates ("0 / 20") and Home show `EmptyState` (✱ + bold line + muted line); theme switcher removed (system theme only); no new libraries.
  - Browser (phone + laptop, light + dark), checked by the user: sign in → Home; all four tabs reachable with the active one highlighted and readable empty states (Templates "0 / 20"); Back from `/about` returns to the last main tab (Home when opened directly); `/nope` friendly not-found with working "Go home"; About orb and text readable in both themes; sign out → `/auth/login`; auth pages styled in both themes.

## F3 Exercises and templates

Branch: `feature/templates`

- [x] **T3.1 Data layer, exercises and variations**
  - `lib/types.ts`, `lib/exercise-library.ts` (the ~40 built-ins listed below), `lib/db.ts` (custom exercises, variations, templates), `lib/store.tsx` (load once, optimistic actions with rollback + error message; if a save fails because the session expired, show a simple "Your session timed out. Please sign in again." message with a link to `/auth/login` instead of the raw error), `lib/validation.ts` name rules; `ExercisePicker` (search, grouped by muscle group, add custom, ⋯ rename/delete custom) and `VariationPicker` (add/rename/delete).
  - AC: add, rename and delete a custom exercise and a variation; all persist across a reload; duplicates and close matches (case, punctuation, spacing, word order, plural "s": "bench press barbell" vs "Bench Press (Barbell)") are blocked with a message naming the existing one; built-ins can't be renamed; a failed save (e.g. dev tools offline) shows a message and the screen goes back to the saved state. A save after the session has expired (e.g. sign out in another tab) shows the session-timed-out message, not "permission denied".

- [x] **T3.2 Templates**
  - `/templates` (list "x / 20", clone, delete with confirm, empty state), `/templates/new`, `/templates/[id]`, `/templates/[id]/edit`; shared `ExerciseEditor` + `SetRow`; completeness rule, unique names, 20 limit; unsaved-changes guard; not-found for unknown ids.
  - AC: create, view, edit, clone and delete templates, all persisting across a reload; a missing weight is blocked with a message naming the exercise and set, and the set is outlined; a duplicate name is blocked; the 21st template is blocked (in the app and by the database trigger); `/templates/fake-id` shows not-found; mid-edit, switching to another tab, Back and Cancel all ask "Discard your changes?" (Keep editing stays with the edits intact, Discard drops them); after Save or a confirmed Discard, reopening the edit page shows the saved template; an edit page left open without changes shows the latest saved template after it changes elsewhere.

- [x] **M3 Milestone check: exercises and templates.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 4 migrations local and remote; DESIGN.md schema matches them (name trim rules, normalized template-name index, `authenticated` grants); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/templates`, `/templates/new`, `/templates/fake-id`, `/about` → `/auth/login`; `/nope` friendly not-found; tab title "Repbook". Name rules run against test cases: "bench press barbell" = "Bench Press (Barbell)", "pullups" = "Pull Up" = "Pull-up", accents and spacing ignored, Dumbbell ≠ Barbell; 42 built-ins with unique ids and names; missing weight names the exercise and set; template names compared ignoring case and spacing; clone numbering "(copy 2)".
  - Code review against the ACs: optimistic saves roll back with a message; expired session shows the timed-out message; 20 limit in the app and the database trigger (same message); built-ins can't be renamed or deleted; soft delete for custom exercises and variations; the leave guard covers tabs, Back, About, Cancel and Sign out; drafts end after Save or Discard; an unchanged edit page shows the latest saved template.
  - Found and fixed: adding a custom exercise from the template form showed Chrome's "Leave site?" prompt. The picker dialog's `<form>` was nested in the template `<form>`, so the browser submitted the page natively. `Dialog` now renders in a portal to `<body>` and stops `submit` from bubbling to the outer form (reproduced and verified in headless Chrome).
  - Browser (phone + laptop, light + dark), checked by the user: custom exercises and variations add, rename, delete and persist; close-match duplicates blocked naming the existing one; built-ins not renamable; offline save rolls back with a message; signed out in another tab → timed-out message; templates create, view, edit, clone, delete persist; missing weight blocked with the set outlined; duplicate name and 21st template blocked; `/templates/fake-id` not-found; tab switch, Back, Cancel, About and Sign out ask "Discard your changes?" (Keep editing keeps edits, Discard drops them); an unchanged edit page shows changes made elsewhere. F1/F2 regression: sign out/in, tabs, Back from `/about`.

## F4 Active workout

Branch: `feature/active-workout`

- [x] **T4.1 Logging a workout**
  - `/workout` start screen (blank + templates), active workout saved to `active_workouts` (debounced) and loaded on sign-in; add exercises, pick/add variation, add/remove sets (Add set copies previous), weight + reps inputs, ✓ tick rules; resume bar + tab dot; discard with confirm.
  - AC: start blank, add Hip Thrust Machine with a new variation "Glute Drive", log and tick sets; reload mid-workout and everything (ticks included) is still there; the same workout appears when signed in on another browser; resume bar and dot show on other pages; discard removes it; switching tabs mid-workout and back keeps everything, including half-typed numbers.

- [x] **T4.2 Finishing and templates**
  - Finish confirm (counts unticked sets left out; needs ≥ 1 ticked set), save to `workouts`, "Workout saved" orb screen; blank start → optional Save as template; template start → Update / Save as new / Don't change; deleted-template case; 20 limit; starting from a template sets `last_used_at`.
  - AC: finish a blank workout and save it as a template; finish a template workout and update the template; repeat and save as new; delete the source template mid-workout and only "Save as new" is offered; unticked sets never reach `workouts`.

- [x] **M4 Milestone check: active workout.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 4 migrations local and remote (F4 added none; DESIGN.md documents the `active_workouts.data` JSON); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/templates`, `/templates/new`, `/templates/fake-id`, `/about` → `/auth/login`; `/nope` friendly not-found; tab title "Repbook".
  - Code review against the ACs: active workout loaded with the rest of the data, saved to `active_workouts` 600 ms after typing stops (sent at once when the tab is hidden; retried after a failed save, never rolled back); weight and reps kept as typed text, so half-typed numbers survive tab switches and reloads; re-read when the browser tab is shown again (another device's edits show up); a tick needs a valid weight and reps, and clearing either un-ticks it; ticked rows are tinted and lose ✕; Add set copies the numbers, never the tick; resume bar + tab dot on every page but `/workout`; Discard asks first. Finish counts the unticked sets left out, needs ≥ 1 ticked set, saves only ticked sets and drops exercises with none; the workout is written to `workouts` before the active one is deleted, and comes back on screen if that save fails. A blank start offers "Save as template"; a template start offers Update / Save as new / Don't change; a template deleted meanwhile (here, in another tab or on another device) leaves only "Save as new"; template rules and the 20 limit apply; starting from a template sets `last_used_at`.
  - Found and fixed: on the "Workout saved" screen, if saving the template (new or update) failed, the store rolled it back and showed the error, but the screen still said "Saved as the template …" / "Updated …". The outcome now clears on a failed save, so the choice is offered again.
  - Browser (phone + laptop, light + dark), checked by the user: blank workout with Hip Thrust Machine + new variation "Glute Drive"; tick rules (✓ disabled until weight and reps, clearing un-ticks, tint, no ✕, Add set copies numbers not the tick); reload and tab switch keep everything (ticks, half-typed numbers); same workout in another browser; resume bar and tab dot; Discard asks; finish leaves unticked sets out and saves as template; template workout Update, then Save as new; template deleted in another tab leaves only "Save as new". F1–F3 regression: sign out/in, Back from `/about`, template edit guard.

## F5 History and Home

Branch: `feature/history-home`

- [x] **T5.1 History and "last time"**
  - `/history` list (date, duration, exercises, sets, volume; newest first; empty state), `/history/[id]` detail with in-place edit (completeness rule, unsaved guard) and delete (confirm), not-found; `LastTimeHint` in the active workout (exercise + variation match).
  - AC: open, edit and delete a past workout; changes persist across a reload; "last time" differs between "Glute Drive" and "Booty Builder"; renaming a variation shows the new name in past workouts; `/history/fake-id` shows not-found; mid-edit, switching tabs, Back and Cancel all ask "Discard your changes?" (Keep editing stays with the edits intact, Discard drops them); after Save or a confirmed Discard, reopening shows the saved workout.

- [x] **T5.2 Home**
  - Start / Resume button, up to 3 template quick-starts (recently used, then recently created) + "All templates", this week's and this month's counts (Monday weeks), last workout.
  - AC: counts are right around a Monday boundary; quick-start order follows use; a new account sees a friendly empty Home.

- [x] **M5 Milestone check: history and Home.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 4 migrations local and remote (F5 added none); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/history/fake-id`, `/templates`, `/about` → `/auth/login`; `/nope` friendly not-found; tab title "Repbook".
  - Code review against the ACs: History newest first with date, duration, exercises, sets, volume, and an empty state; `/history/[id]` shows every exercise, variation (deleted ones keep their name; renames show everywhere) and set; edit in place keeps date and times, needs ≥ 1 exercise and a weight + reps on every set (problem set outlined and focused), saves through the store with rollback; Delete asks first; unknown id → not-found. Tab switch, Back and Cancel mid-edit ask "Discard your changes?"; after Save or Discard the page shows the saved workout. "Last time" matches exercise **and** variation (none only matches none). Home: Start/Resume, up to 3 templates (recently used, then created) + "All templates", week (from Monday) and month counts that roll over at midnight, last workout, empty states. Monday boundary and "last time" matching checked with a script (Sun 23:59 counts in the old week, Mon 00:00 in the new one; "Glute Drive" and "Booty Builder" give different sets).
  - Found and fixed: with unsaved edits to a past workout (or template) that gets deleted on another device, the page switched to "not found" but still counted the edits as unsaved, so every link opened a hidden "Discard?" dialog and the user was stuck. Edits to a deleted item no longer guard the page.
  - Browser (phone + laptop, light + dark), checked by the user: History list and empty state; past-workout edit, blocked incomplete set, delete; Discard guard on tab switch, Back and Cancel; `/history/fake-id` not-found; "Last time" per variation and renamed variations; Home Start/Resume, quick-start order, counts, last workout, empty Home. F1–F4 regression.

## F6 Reorder exercises

Branch: `feature/reorder-exercises`

- [x] **T6.1 Move exercises up and down**
  - ↑/↓ buttons in the `ExerciseEditor` exercise header (active workout, template edit, past-workout edit); first can't go up, last can't go down; `aria-label` "Move <exercise> up/down"; focus stays on the moved button. No database change (order = array order).
  - AC: reorder in all three places; the new order shows after a reload and in the saved workout/template; keyboard-only reordering works.

- [x] **M6 Milestone check: reorder.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 4 migrations local and remote (F6 added none); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/history/fake-id`, `/templates`, `/templates/new`, `/templates/fake-id`, `/about` → `/auth/login`; `/nope` friendly not-found; tab title "Repbook".
  - Code review against the ACs: one `ExerciseEditor` serves the active workout, template edit and past-workout edit, so ↑/↓ exist in all three; first ↑ and last ↓ are disabled; labels "Move <exercise> up/down"; a move swaps two array entries and focus returns to the same button (or the other one when it's now disabled at the top/bottom), so keyboard-only reordering keeps its place. Order is array order and `templates.exercises`, `workouts.exercises` and `active_workouts.data` store JSON arrays in that order (nothing re-sorts them), so it survives a reload and carries into saved workouts and templates. A reorder counts as an unsaved edit in the template and past-workout forms (Discard guard applies); moving back to the original order clears it. Nothing found to fix.
  - Browser (phone + laptop, light + dark), checked by the user: ↑/↓ in the active workout (order kept after a reload and in the saved workout), template edit (saved order, Discard guard after a reorder, workout started from it keeps the order) and past-workout edit; top ↑ and bottom ↓ disabled; keyboard-only reordering keeps focus; long names wrap at phone width. F1–F5 regression.

## F7 Rest timers

Branch: `feature/rest-timers`

- [x] **T7.1 Rest settings**
  - Migration `add_rest_timers` (`default_rest_seconds` on `templates` and `workouts`) + DESIGN.md update; `restSeconds` per exercise in the JSON; default rest control on the workout and template form; per-exercise override in the exercise ⋯ menu; copied template → workout and workout → template.
  - AC: migration file pushed and listed; default and overrides persist on templates, active workouts and saved workouts across a reload; values outside 0–600 are rejected.

- [x] **T7.2 Countdown**
  - `RestTimer` bar: starts when a set is ticked (override, else default; 0 = none), end timestamp stored with the active workout, +15s, Skip, "Rest done" cue + `navigator.vibrate` where supported; restarts on the next tick.
  - AC: the timer length matches the override when set and the default otherwise; reload mid-rest and the countdown continues from the right time; +15s and Skip work; finishing a workout clears it.

- [x] **M7 Milestone check: rest timers.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 5 migrations local and remote (`add_rest_timers` included; DESIGN.md documents `default_rest_seconds` on `templates` and `workouts`, its 0–600 check, `restSeconds` in the `exercises` JSON and `rest` in `active_workouts.data`); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/history/fake-id`, `/templates`, `/templates/new`, `/templates/fake-id`, `/about` → `/auth/login`; `/nope` friendly not-found; tab title "Repbook". Rest input run against test cases: "90", "1:30", "0", "600", "10:00", " 45 " accepted; "601", "10:01", "-5", "1.5", "abc" rejected with the 0–600 message; empty asks for a value (an empty override means "use the default").
  - Code review against the ACs: default rest (starts at 90) on the active workout and template form, per-exercise override in the exercise ⋯ menu shown as "Rest 2:00", "Use default" clears it; both kept on templates, active workouts and saved workouts (database check 0–600, app rejects outside it, unreadable stored values fall back to 90 / default); copied template → workout on start and workout → template on Save as new / Update, clone keeps them. Ticking a set (re)starts the countdown with the exercise's override, else the default; 0 = no timer. The countdown is an end time stored in `active_workouts.data`, so a reload or another device continues from the right second; +15s adds to the end (or starts 15 s once it's over), Skip clears it; "Rest done" with a single pulse and `navigator.vibrate` only when watched reaching zero; the bar hides a minute later. Finishing deletes the active workout, so the timer goes with it and is never copied into `workouts`. Nothing found to fix.
  - Browser (phone + laptop, light + dark): the user gave the go-ahead to open the PR (2026-12-08).

## F8 History analytics

Branch: `feature/history-analytics`

- [x] **T8.1 Workouts per week chart**
  - `weeklyWorkoutCounts(workouts, 12)` in `lib/summary.ts` (Monday weeks, local time, zero-filled); `WeeklyChart` inline SVG at the top of `/history` per DESIGN.md; screen-reader summary; hidden behind the empty state when there are no workouts.
  - AC: bar counts match the history list for the same weeks (checked with workouts on a Sunday and the following Monday); this week is highlighted; readable at phone and laptop width in light and dark; editing or deleting a workout updates the chart.

- [x] **M8 Milestone check: analytics.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app; all 5 migrations local and remote (F8 added none: the chart only reads `workouts.started_at`); signed-out reads and inserts refused on all five tables; signed out, `/`, `/workout`, `/history`, `/history/fake-id`, `/templates`, `/templates/new`, `/templates/fake-id`, `/about` → `/auth/login`; `/auth/*` pages public; `/nope` friendly not-found; tab title "Repbook". `weeklyWorkoutCounts` checked with a script in three time zones (Europe/Vilnius, America/New_York, Pacific/Auckland): 12 weeks, each starting Monday at local midnight across daylight-saving changes; Sun 23:59 counts in the old week, Mon 00:00 in the new one; workouts after this week or before the first week left out; no workouts → 12 zeros; "this week" switches over at Monday 00:00.
  - Code review against the ACs and DESIGN.md: 12 bars, oldest on the left, this week in the glow gradient with a bold count and label, others muted; empty weeks keep a 2 px stub; the count above each bar, short week labels below (in the browser's locale; every other one hidden at phone width so they don't collide); inline SVG in percentages, so it fills the column at any width; screen-reader summary with every week's count; replaced by the empty state with no workouts. The chart reads the same store list as History, so editing or deleting a workout updates both at once, and `useToday` re-renders it at midnight so a new Monday starts a new bar while the page stays open. Nothing found to fix.
  - Browser (phone + laptop, light + dark), checked by the user: chart above the History list with counts matching the list, this week highlighted, labels readable at both widths and in both themes, editing or deleting a workout updates it, empty state with no workouts; the user gave the go-ahead to open the PR (2026-12-08).

## F9 README and final check

Branch: `docs/readme`

- [x] **T9.1 README**
  - What the app does; which app option was chosen (the workout logger, built on the Next.js + Supabase starter); how to run it locally (Node 20.9+, `npm install`, create a Supabase project, `.env.example` → `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and where to find them, `npx supabase login` / `link` / `db push`, Site URL setting, `npm run dev`); a screenshot of the local app in `docs/screenshots/`, plus a few of the key screens (Home, active workout, History, Templates) with sample data; a section saying the sign-up page and migration file were built on `feature/signup-and-schema` with a link to its merged PR; the course context.
  - AC: a newcomer can follow the README from clone to a signed-in app; the screenshot shows the current UI; the PR link opens the merged PR.

- [x] **M9 Final check: the full AGENTS.md verification checklist.** Result: **pass** (2026-12-08).
  - Automated: `main` merged in (already up to date); lint and build pass; dev server serves the app at localhost:3000; all 5 migrations local and remote, each table with RLS enabled, four `authenticated` policies and the `authenticated` grants, matching DESIGN.md's schema section; signed-out reads refused and inserts rejected on all five tables; signed out, `/`, `/workout`, `/history`, `/history/fake-id`, `/templates`, `/templates/new`, `/templates/fake-id`, `/templates/fake-id/edit`, `/about` → `/auth/login`; every `/auth/*` page public (200); `/nope` → 404 with the friendly "Nothing here" + "Go home"; tab title "Repbook"; no `.env` file other than `.env.example` tracked or in history.
  - Since the M8 merge, only the README, its screenshots and this file changed, so the code checks of M1–M8 still hold. README (T9.1): the screenshots it shows exist in `docs/screenshots/`; the sign-up PR link points to PR #2 (`feature/signup-and-schema`, merged 2026-12-07).
  - Browser (phone + laptop, light + dark), checked by the user: the full AGENTS.md verification checklist; the user gave the go-ahead to open the PR (2026-12-08).

---

## Issue fix order

Open issues from the 2026-12-16 audit and earlier, in the order to fix them. Start each one in a fresh session with **"Fix issue #<number>."** Take the first unticked one; the fix's branch ticks it, so it's ticked on `main` once its PR is merged. A **PR group** line under a heading means the listed issues share one branch and one PR (see [How to fix a GitHub issue](#how-to-fix-a-github-issue)); every other issue gets its own. While a group is in progress, its ticks are only on the group's branch: read this list there to find the next issue. Data loss comes first, then medium bugs, then groundwork, then polish.

**1. Safety net**
- [x] #6 Vitest unit tests (includes the "Lat Pull Down" duplicate-name fix)

**2. Data loss or misleading the user (priority: high)**

- [x] #12 Unsaved sets lost after a session timeout; Sign out ends every device

PR group A · branch `fix/data-safety` · closes #13, #1, #2
- [x] #13 A later successful save hides an earlier failed one (before #8)
- [x] #1 Template edits lost from two tabs (includes refreshing exercises and variations on tab return)
- [x] #2 Being offline looks like being signed out

**3. Medium**

PR group B · branch `fix/medium-bugs` · closes #3, #14, #5, #4 (start after group A is merged: #3 reuses #1's conflict handling)
- [ ] #3 Past workout edits lost from two tabs (after #1: reuses its conflict handling)
- [ ] #14 Finishing on two screens saves the workout twice
- [ ] #5 Return to the original page after signing in
- [ ] #4 Browse exercises overlay doesn't trap focus

**4. Groundwork, in this order**
- [ ] #7 Playwright test and CI (after #6)
- [ ] #8 Split `lib/store.tsx` (after #6, #7, #13)
- [ ] #9 React Compiler (after #8)

**5. Polish, performance, features**
- [ ] #15 Start button on the Templates pages
- [ ] #10 Page-shaped loading skeletons
- [ ] #16 Load only recent history (after #8 and #3)
- [ ] #11 Progress chart

New issues go into this list where their priority fits.

---

## Built-in exercise library

| Muscle group | Exercises |
|---|---|
| Chest | Bench Press (Barbell), Bench Press (Dumbbell), Incline Bench Press (Barbell), Incline Bench Press (Dumbbell), Chest Press Machine, Chest Fly (Cable), Push-up |
| Back | Deadlift (Barbell), Bent-over Row (Barbell), Row (Dumbbell), Seated Cable Row, Lat Pulldown, Pull-up, Assisted Pull-up Machine |
| Shoulders | Overhead Press (Barbell), Shoulder Press (Dumbbell), Shoulder Press Machine, Lateral Raise (Dumbbell), Face Pull (Cable) |
| Arms | Bicep Curl (Barbell), Bicep Curl (Dumbbell), Hammer Curl (Dumbbell), Tricep Pushdown (Cable), Overhead Tricep Extension (Dumbbell), Dip |
| Legs | Squat (Barbell), Goblet Squat (Dumbbell), Leg Press Machine, Romanian Deadlift (Barbell), Romanian Deadlift (Dumbbell), Leg Extension Machine, Leg Curl Machine, Walking Lunge (Dumbbell), Calf Raise Machine |
| Glutes | Hip Thrust (Barbell), Hip Thrust Machine, Glute Bridge, Hip Abduction Machine, Cable Kickback |
| Core | Plank, Hanging Leg Raise, Cable Crunch |

Ids: `builtin:` + the name lower-cased with runs of non-letters/digits replaced by `-` (e.g. `builtin:bench-press-barbell`).

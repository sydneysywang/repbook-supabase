# repbook.

A calm, simple workout logger for busy people who train two or three times a week, often at different gyms. Sign up, save the routines you do most, tick off sets as you go, rest the right amount between them, and see what you lifted last time. Your data is stored in Supabase and tied to your account, so it follows you across devices.

![Repbook's login page running locally](docs/screenshots/login.png)

## What it does

- **Accounts:** sign up with email and password, confirm by email, log in, reset a forgotten password. Every page except `/auth/*` and the not-found page needs a signed-in user, and each account only ever sees its own data (Postgres row-level security).
- **Exercises:** about 40 built-in exercises grouped by muscle group, plus your own custom exercises. **Variations** record the specific machine you used at a given gym ("Glute Drive", "Booty Builder").
- **Templates:** up to 20 saved routines (exercises, sets, rest times). Create, edit, clone, delete, and start a workout from one in one tap.
- **Active workout:** log weight and reps, tick sets as you finish them, see what you did **last time** with the same exercise and variation, and reorder exercises. It's saved to the database as you go, so it survives a reload and shows up on another device.
- **Rest timer:** ticking a set starts a countdown (a default rest per workout, overridable per exercise), with +15s and Skip.
- **Finishing:** only ticked sets are saved; optionally save the workout as a new template or update the one you started from.
- **History and Home:** past workouts with duration, sets and volume, a workouts-per-week chart for the last 12 weeks, editing and deleting past workouts; Home shows Start/Resume, your top templates, and this week's and this month's counts.

## Screenshots

Sample data, phone width.

| Home | Active workout | History | Templates |
|---|---|---|---|
| <img src="docs/screenshots/home.png" alt="Home: resume the workout in progress, this week's and this month's counts, one-tap templates" width="200"> | <img src="docs/screenshots/workout.png" alt="Active workout: ticked sets, last time's numbers and the rest timer with +15s and Skip" width="200"> | <img src="docs/screenshots/history.png" alt="History: workouts per week for the last 12 weeks and past workouts with duration, sets and volume" width="200"> | <img src="docs/screenshots/templates.png" alt="Templates: the list with its 3 / 20 count" width="200"> |

## Course context

Repbook is a practice project for the Turing College **"Building with AI"** course (Sprint 2). App option chosen: **the workout logger**, built on the official **Next.js + Supabase starter** (`create-next-app -e with-supabase`).

It was built feature by feature with Claude Code: each task in its own session on the feature's branch, then a separate milestone-check session, then one pull request per feature, merged after a check in the browser. The plan, acceptance criteria and every milestone result are in [`docs/features.md`](docs/features.md).

### Sign-up page and database migration

The self-service sign-up page (`app/auth/sign-up`, `components/sign-up-form.tsx`) and the first database migration ([`supabase/migrations/20261207132833_create_core_schema.sql`](supabase/migrations/20261207132833_create_core_schema.sql)) were built on the **`feature/signup-and-schema`** branch and merged as PR #2 ("F1 Sign-up page and database schema") in the course repository. Later schema changes are further migration files in the same folder.

## Tech

- Next.js 16 (App Router, Cache Components), React 19, TypeScript
- Tailwind CSS with shadcn/ui pieces, `lucide-react` icons, light/dark following the system
- Supabase: Postgres with row-level security, Auth (email + password) via `@supabase/ssr`; the `supabase` CLI for migrations

## Run it locally

Repbook runs locally only, at http://localhost:3000. There's no deployed version.

### 1. Prerequisites

- **Node.js 20.9 or newer** (`node -v`)
- A free **Supabase** account: https://supabase.com

### 2. Get the code and install

```bash
git clone https://github.com/sydneysywang/repbook-supabase.git
cd repbook-supabase
npm install
```

The repo's `.npmrc` sets `min-release-age=7` (npm skips package versions less than a week old); `package-lock.json` already pins versions that satisfy it.

### 3. Create a Supabase project

In the [Supabase dashboard](https://supabase.com/dashboard), click **New project**, pick a name and region, and set a **database password**. Save the password: the CLI asks for it in step 5.

### 4. Add your keys

```bash
cp .env.example .env.local
```

Fill in the two values in `.env.local`:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Dashboard → your project → **Connect** (or **Project Settings → API Keys**): the Project URL, `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Same place: the **publishable** key, `sb_publishable_…` |

`.env.local` is git-ignored: never commit it. Use only the publishable key; the app never needs the secret (service-role) key.

### 5. Create the database tables

The tables, access rules and triggers are the migration files in `supabase/migrations/`. Apply them with the Supabase CLI (already a dev dependency):

```bash
npx supabase login                          # opens a browser to sign in
npx supabase link --project-ref <ref>       # <ref> is the part before .supabase.co; asks for the database password
npx supabase db push --remote               # applies every migration in supabase/migrations/
npx supabase migration list --remote        # check: each migration shows under Local and Remote
```

Afterwards, **Table Editor** in the dashboard shows five tables (`custom_exercises`, `variations`, `templates`, `workouts`, `active_workouts`), each with RLS enabled.

### 6. Point Supabase Auth at your local app

Dashboard → **Authentication → URL Configuration** → set **Site URL** to `http://localhost:3000` and save. Confirmation and password-reset emails link back to this address.

Leave **Confirm email** on (the default, under **Authentication → Sign In / Providers → Email**): new accounts confirm by email before signing in.

Then, under **Authentication → Emails**, change the link in two templates (keep the rest of the text):

- **Confirm signup:** `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm your email</a>`
- **Reset password:** `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Reset your password</a>`

With these links the one-time token is only used when you click **Confirm** on Repbook's page, so email security scanners that open every link can't use it up, and the link works in any browser. (The default templates also work, but Supabase uses the token as soon as the link is opened, and the link must be opened in the browser you signed up in.)

### 7. Start the app

```bash
npm run dev
```

Open http://localhost:3000. You land on the login page: click **Sign up**, enter an email and a password (8+ characters), open the confirmation email and click its link. You're signed in on Home. Start a blank workout or create a template to begin.

Other scripts: `npm run lint`, `npm run build`, `npm start` (serves the production build).

## Project docs

- [`AGENTS.md`](AGENTS.md): product rules and how every Claude Code session works in this repo
- [`DESIGN.md`](DESIGN.md): visual design, architecture and database schema
- [`docs/features.md`](docs/features.md): features, tasks, acceptance criteria and milestone checks

// Every table read and write goes through here (AGENTS.md → "Where Supabase is
// called"). Runs in the browser with the user's session; RLS limits every
// query to the user's own rows. Inserts never send user_id: the column
// default (auth.uid()) fills it. Rows are mapped snake_case ↔ lib/types.ts.

import { createClient } from "@/lib/supabase/client";
import type {
  ActiveSetEntry,
  ActiveWorkout,
  Exercise,
  MuscleGroup,
  RestCountdown,
  SetEntry,
  Template,
  Variation,
  Workout,
  WorkoutExercise,
} from "@/lib/types";
import { DEFAULT_REST_SECONDS, isValidRest } from "@/lib/validation";

// ─── Errors ──────────────────────────────────────────────────

export type DbErrorKind =
  /** The request never got an answer (offline, server unreachable). */
  | "network"
  /** Signed out (e.g. in another tab) or the session expired. */
  | "session"
  /** A unique rule in the database said no (e.g. a template name). */
  | "duplicate"
  /** A check in the database said no (e.g. the 20-template limit). */
  | "rule"
  /** The row to change doesn't exist (e.g. deleted on another device). */
  | "missing"
  /** The row changed elsewhere since this screen read it (a ConflictError). */
  | "conflict"
  | "other";

export class DbError extends Error {
  constructor(
    readonly kind: DbErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "DbError";
  }
}

/**
 * A versioned save found the row changed elsewhere (another tab or device)
 * since this screen read it, so nothing was written. `latest` is the row as
 * the database has it now.
 */
export class ConflictError<T> extends DbError {
  constructor(readonly latest: T) {
    super("conflict", "Changed elsewhere since it was read.");
    this.name = "ConflictError";
  }
}

type PostgrestLikeError = { code?: string; message?: string };

/** Turns a Supabase response error into a DbError with a plain kind. */
function toDbError(error: PostgrestLikeError, status: number): DbError {
  const message = error.message ?? "Unknown error";
  // postgrest-js reports a failed fetch as status 0 ("TypeError: Failed to fetch").
  if (status === 0) return new DbError("network", message);
  // PostgREST answers 401 when the request isn't signed in (no session, so
  // it ran as `anon`, whose access is revoked) or the JWT expired (PGRST30x).
  if (status === 401 || error.code?.startsWith("PGRST30")) {
    return new DbError("session", message);
  }
  if (error.code === "23505") return new DbError("duplicate", message);
  if (error.code === "23514") return new DbError("rule", message);
  return new DbError("other", message);
}

/** Throws a DbError when a Supabase response carries an error. */
function check<T>(response: {
  data: T;
  error: PostgrestLikeError | null;
  status: number;
}): T {
  if (response.error) throw toDbError(response.error, response.status);
  return response.data;
}

/**
 * True when there's no verified signed-in user in this browser. Used to tell
 * a timed-out session apart from other failures.
 */
export async function isSignedOut(): Promise<boolean> {
  try {
    const { data } = await createClient().auth.getClaims();
    return !data?.claims?.sub;
  } catch {
    return false;
  }
}

// ─── Custom exercises ────────────────────────────────────────

type CustomExerciseRow = {
  id: string;
  name: string;
  muscle_group: string;
  deleted: boolean;
};

function toExercise(row: CustomExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscle_group as MuscleGroup,
    builtIn: false,
    deleted: row.deleted,
  };
}

/** All of the user's custom exercises, soft-deleted ones included. */
export async function listCustomExercises(): Promise<Exercise[]> {
  const rows = check(
    await createClient()
      .from("custom_exercises")
      .select("id, name, muscle_group, deleted")
      .order("created_at"),
  ) ?? [];
  return rows.map(toExercise);
}

export async function insertCustomExercise(exercise: Exercise): Promise<void> {
  check(
    await createClient().from("custom_exercises").insert({
      id: exercise.id,
      name: exercise.name,
      muscle_group: exercise.muscleGroup,
    }),
  );
}

export async function updateCustomExercise(
  id: string,
  changes: { name?: string; deleted?: boolean },
): Promise<void> {
  await updateOne("custom_exercises", id, changes);
}

// ─── Variations ──────────────────────────────────────────────

type VariationRow = {
  id: string;
  exercise_id: string;
  name: string;
  deleted: boolean;
};

function toVariation(row: VariationRow): Variation {
  return {
    id: row.id,
    exerciseId: row.exercise_id,
    name: row.name,
    deleted: row.deleted,
  };
}

/** All of the user's variations, soft-deleted ones included. */
export async function listVariations(): Promise<Variation[]> {
  const rows = check(
    await createClient()
      .from("variations")
      .select("id, exercise_id, name, deleted")
      .order("created_at"),
  ) ?? [];
  return rows.map(toVariation);
}

export async function insertVariation(variation: Variation): Promise<void> {
  check(
    await createClient().from("variations").insert({
      id: variation.id,
      exercise_id: variation.exerciseId,
      name: variation.name,
    }),
  );
}

export async function updateVariation(
  id: string,
  changes: { name?: string; deleted?: boolean },
): Promise<void> {
  await updateOne("variations", id, changes);
}

// ─── Templates ───────────────────────────────────────────────

type TemplateRow = {
  id: string;
  name: string;
  default_rest_seconds: number;
  exercises: unknown;
  created_at: string;
  updated_at: string;
  last_used_at: string | null;
};

const TEMPLATE_COLUMNS =
  "id, name, default_rest_seconds, exercises, created_at, updated_at, last_used_at";

function toTemplate(row: TemplateRow): Template {
  return {
    id: row.id,
    name: row.name,
    defaultRestSeconds: parseDefaultRest(row.default_rest_seconds),
    // Templates never store a variation.
    exercises: parseExercises(row.exercises).map((exercise) => ({
      ...exercise,
      variationId: null,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastUsedAt: row.last_used_at,
  };
}

/** The `exercises` JSON for a template: no variations. */
function templateExercisesJson(exercises: WorkoutExercise[]) {
  return exercises.map(({ id, exerciseId, restSeconds, sets }) => ({
    id,
    exerciseId,
    restSeconds,
    sets: sets.map(({ id, weight, reps }) => ({ id, weight, reps })),
  }));
}

export async function listTemplates(): Promise<Template[]> {
  const rows = check(
    await createClient()
      .from("templates")
      .select(TEMPLATE_COLUMNS)
      .order("created_at"),
  ) ?? [];
  return rows.map(toTemplate);
}

export async function insertTemplate(template: Template): Promise<void> {
  check(
    await createClient()
      .from("templates")
      .insert({
        id: template.id,
        name: template.name,
        default_rest_seconds: template.defaultRestSeconds,
        exercises: templateExercisesJson(template.exercises),
        created_at: template.createdAt,
        updated_at: template.updatedAt,
        last_used_at: template.lastUsedAt,
      }),
  );
}

/** One template, or null when it doesn't exist (e.g. deleted elsewhere). */
export async function getTemplate(id: string): Promise<Template | null> {
  const row = check(
    await createClient()
      .from("templates")
      .select(TEMPLATE_COLUMNS)
      .eq("id", id)
      .maybeSingle(),
  );
  return row ? toTemplate(row) : null;
}

/**
 * Saves changes to a template. With `expectedVersion` (the `updatedAt` this
 * screen last saw saved), it only writes while the row still has it: if the
 * template changed elsewhere meanwhile, it throws a ConflictError with the
 * latest version instead of overwriting it. Marking a template used
 * (`lastUsedAt` only) needs no version.
 */
export async function updateTemplate(
  id: string,
  changes: Partial<
    Pick<
      Template,
      "name" | "defaultRestSeconds" | "exercises" | "updatedAt" | "lastUsedAt"
    >
  >,
  expectedVersion?: string,
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (changes.name !== undefined) row.name = changes.name;
  if (changes.defaultRestSeconds !== undefined) {
    row.default_rest_seconds = changes.defaultRestSeconds;
  }
  if (changes.exercises !== undefined) {
    row.exercises = templateExercisesJson(changes.exercises);
  }
  if (changes.updatedAt !== undefined) row.updated_at = changes.updatedAt;
  if (changes.lastUsedAt !== undefined) row.last_used_at = changes.lastUsedAt;
  if (expectedVersion === undefined) {
    await updateOne("templates", id, row);
    return;
  }
  const data = check(
    await createClient()
      .from("templates")
      .update(row)
      .eq("id", id)
      .eq("updated_at", expectedVersion)
      .select("id"),
  );
  if (data?.length) return;
  // Nothing written: changed elsewhere (the row is still there) or deleted.
  const latest = await getTemplate(id);
  if (latest) throw new ConflictError(latest);
  throw new DbError("missing", `No templates row with id ${id}`);
}

export async function deleteTemplate(id: string): Promise<void> {
  check(await createClient().from("templates").delete().eq("id", id));
}

// ─── Workouts ────────────────────────────────────────────────

type WorkoutRow = {
  id: string;
  started_at: string;
  finished_at: string;
  template_id: string | null;
  default_rest_seconds: number;
  exercises: unknown;
};

function toWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    templateId: row.template_id,
    defaultRestSeconds: parseDefaultRest(row.default_rest_seconds),
    exercises: parseExercises(row.exercises),
  };
}

/** The user's saved workouts, newest first. */
export async function listWorkouts(): Promise<Workout[]> {
  const rows = check(
    await createClient()
      .from("workouts")
      .select(
        "id, started_at, finished_at, template_id, default_rest_seconds, exercises",
      )
      .order("started_at", { ascending: false }),
  ) ?? [];
  return rows.map(toWorkout);
}

/**
 * Saves a finished workout. Safe to retry with the same id (e.g. after a
 * save whose answer was lost): it replaces the row instead of adding a
 * second one. `templateGone` = the template it was started from no longer
 * exists (deleted, maybe in another tab or on another device), so it was
 * saved without the link.
 */
export async function insertWorkout(
  workout: Workout,
): Promise<{ templateGone: boolean }> {
  const row = {
    id: workout.id,
    started_at: workout.startedAt,
    finished_at: workout.finishedAt,
    template_id: workout.templateId,
    default_rest_seconds: workout.defaultRestSeconds,
    exercises: workoutExercisesJson(workout.exercises),
  };
  const response = await createClient().from("workouts").upsert(row);
  // 23503: the template it was started from was deleted (maybe on another
  // device) after this screen last heard of it. The workout still counts:
  // save it without the link.
  if (response.error?.code === "23503" && row.template_id) {
    check(
      await createClient()
        .from("workouts")
        .upsert({ ...row, template_id: null }),
    );
    return { templateGone: true };
  }
  check(response);
  return { templateGone: false };
}

/** Replaces a saved workout's exercises, variations and sets. */
export async function updateWorkoutExercises(
  id: string,
  exercises: WorkoutExercise[],
): Promise<void> {
  await updateOne("workouts", id, {
    exercises: workoutExercisesJson(exercises),
  });
}

/** Deletes a saved workout (already gone counts as done). */
export async function deleteWorkout(id: string): Promise<void> {
  check(await createClient().from("workouts").delete().eq("id", id));
}

/** The `exercises` JSON for a saved workout. */
function workoutExercisesJson(exercises: WorkoutExercise[]) {
  return exercises.map(({ id, exerciseId, variationId, restSeconds, sets }) => ({
    id,
    exerciseId,
    variationId,
    restSeconds,
    sets: sets.map(({ id, weight, reps }) => ({ id, weight, reps })),
  }));
}

// ─── Active workout ──────────────────────────────────────────

/**
 * The workout in progress as this screen last saw it. `version` is the row's
 * `updated_at`: saves and deletes only go through while the row still has
 * it, so a stale tab or device can't overwrite or bring back a workout that
 * changed or ended elsewhere.
 */
export type StoredActiveWorkout = {
  /** Null if the row can't be read (it's then overwritten by the next start). */
  workout: ActiveWorkout | null;
  version: string;
};

/** Whether a versioned write went through, and the row's new version. */
export type ActiveWorkoutWrite =
  | { ok: true; version: string | null }
  /** The row changed or was removed elsewhere since `version`. */
  | { ok: false };

/** The user's workout in progress, or null when there's no row. */
export async function getActiveWorkout(): Promise<StoredActiveWorkout | null> {
  const row = check(
    await createClient()
      .from("active_workouts")
      .select("data, updated_at")
      .maybeSingle(),
  );
  return row
    ? { workout: parseActiveWorkout(row.data), version: row.updated_at }
    : null;
}

/**
 * Saves the workout in progress. `version` null: a new workout, inserted
 * (fails if one is already running elsewhere). Otherwise it replaces the row
 * only if it still has `version`.
 */
export async function saveActiveWorkout(
  workout: ActiveWorkout,
  version: string | null,
): Promise<ActiveWorkoutWrite> {
  const values = {
    data: activeWorkoutJson(workout),
    updated_at: new Date().toISOString(),
  };
  if (version === null) {
    const response = await createClient()
      .from("active_workouts")
      .insert(values)
      .select("updated_at")
      .single();
    // 23505: the user already has a row (one per user): a workout started
    // on another device.
    if (response.error?.code === "23505") return { ok: false };
    const row = check(response);
    if (!row) throw new DbError("other", "The saved workout wasn't returned.");
    return { ok: true, version: row.updated_at };
  }
  const rows = check(
    await createClient()
      .from("active_workouts")
      .update(values)
      .eq("updated_at", version)
      .select("updated_at"),
  );
  return rows?.length
    ? { ok: true, version: rows[0].updated_at }
    : { ok: false };
}

/**
 * Ends the workout in progress (Discard or Finish), if the row still has
 * `version`. RLS limits this to the user's own row.
 */
export async function deleteActiveWorkout(
  version: string,
): Promise<ActiveWorkoutWrite> {
  const rows = check(
    await createClient()
      .from("active_workouts")
      .delete()
      .eq("updated_at", version)
      .select("user_id"),
  );
  return rows?.length ? { ok: true, version: null } : { ok: false };
}

function activeWorkoutJson(workout: ActiveWorkout) {
  return {
    startedAt: workout.startedAt,
    templateId: workout.templateId,
    defaultRestSeconds: workout.defaultRestSeconds,
    exercises: workout.exercises.map(
      ({ id, exerciseId, variationId, restSeconds, sets }) => ({
        id,
        exerciseId,
        variationId,
        restSeconds,
        sets: sets.map(({ id, weight, reps, done }) => ({
          id,
          weight,
          reps,
          done,
        })),
      }),
    ),
    rest: workout.rest && {
      endsAt: workout.rest.endsAt,
      seconds: workout.rest.seconds,
    },
  };
}

/** Reads `active_workouts.data` defensively: bad entries are skipped. */
export function parseActiveWorkout(value: unknown): ActiveWorkout | null {
  if (!value || typeof value !== "object") return null;
  const { startedAt, templateId, defaultRestSeconds, exercises, rest } =
    value as Record<string, unknown>;
  if (typeof startedAt !== "string") return null;
  return {
    startedAt,
    templateId: typeof templateId === "string" ? templateId : null,
    defaultRestSeconds: parseDefaultRest(defaultRestSeconds),
    exercises: Array.isArray(exercises)
      ? exercises.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const { id, exerciseId, variationId, restSeconds, sets } =
            item as Record<string, unknown>;
          if (typeof id !== "string" || typeof exerciseId !== "string") {
            return [];
          }
          return [
            {
              id,
              exerciseId,
              variationId: typeof variationId === "string" ? variationId : null,
              restSeconds: parseRestOverride(restSeconds),
              sets: Array.isArray(sets) ? sets.flatMap(parseActiveSet) : [],
            },
          ];
        })
      : [],
    rest: parseRestCountdown(rest),
  };
}

/** A stored rest countdown, or null if missing or malformed. */
function parseRestCountdown(value: unknown): RestCountdown | null {
  if (!value || typeof value !== "object") return null;
  const { endsAt, seconds } = value as Record<string, unknown>;
  if (typeof endsAt !== "string" || Number.isNaN(Date.parse(endsAt))) {
    return null;
  }
  if (typeof seconds !== "number" || !(seconds > 0)) return null;
  return { endsAt, seconds };
}

function parseActiveSet(item: unknown): ActiveSetEntry[] {
  if (!item || typeof item !== "object") return [];
  const { id, weight, reps, done } = item as Record<string, unknown>;
  if (typeof id !== "string") return [];
  const text = (v: unknown) =>
    typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
  return [{ id, weight: text(weight), reps: text(reps), done: done === true }];
}

// ─── Helpers ─────────────────────────────────────────────────

/**
 * Updates one row by id. RLS hides other users' rows and rows that no longer
 * exist, which would otherwise "succeed" with nothing changed: the returned
 * row proves the update happened.
 */
async function updateOne(
  table: "custom_exercises" | "variations" | "templates" | "workouts",
  id: string,
  row: Record<string, unknown>,
): Promise<void> {
  const data = check(
    await createClient().from(table).update(row).eq("id", id).select("id"),
  );
  if (!data || data.length === 0) {
    // Signed out runs as anon, which gets "permission denied" (401) first;
    // an empty result here means the row is gone (deleted elsewhere).
    throw new DbError("missing", `No ${table} row with id ${id}`);
  }
}

/** Reads the `exercises` JSON defensively: bad entries are skipped. */
function parseExercises(value: unknown): WorkoutExercise[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): WorkoutExercise[] => {
    if (!item || typeof item !== "object") return [];
    const { id, exerciseId, variationId, restSeconds, sets } = item as Record<
      string,
      unknown
    >;
    if (typeof id !== "string" || typeof exerciseId !== "string") return [];
    return [
      {
        id,
        exerciseId,
        variationId: typeof variationId === "string" ? variationId : null,
        restSeconds: parseRestOverride(restSeconds),
        sets: Array.isArray(sets) ? sets.flatMap(parseSet) : [],
      },
    ];
  });
}

function parseSet(item: unknown): SetEntry[] {
  if (!item || typeof item !== "object") return [];
  const { id, weight, reps } = item as Record<string, unknown>;
  if (typeof id !== "string") return [];
  return [
    {
      id,
      weight: typeof weight === "number" ? weight : null,
      reps: typeof reps === "number" ? reps : null,
    },
  ];
}

/** A stored default rest; anything unreadable counts as the usual 90 s. */
function parseDefaultRest(value: unknown): number {
  return isValidRest(value) ? value : DEFAULT_REST_SECONDS;
}

/** A stored rest override; missing or unreadable = use the default. */
function parseRestOverride(value: unknown): number | null {
  return isValidRest(value) ? value : null;
}

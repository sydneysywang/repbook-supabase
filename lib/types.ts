// App-wide data types. Rows from Supabase are mapped to these in lib/db.ts
// (snake_case columns ↔ camelCase fields). See DESIGN.md → "Database schema".

export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Glutes",
  "Core",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

/**
 * A built-in exercise (id `builtin:<slug>`, lives in code) or a custom one
 * (uuid, `custom_exercises` row). `deleted` = soft-deleted custom exercise:
 * hidden from pickers, still named in past workouts.
 */
export type Exercise = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  builtIn: boolean;
  deleted: boolean;
};

/** A user's version of one exercise, e.g. a specific machine at one gym. */
export type Variation = {
  id: string;
  exerciseId: string;
  name: string;
  deleted: boolean;
};

/** One set. Null while not filled in yet (only allowed in the active workout). */
export type SetEntry = {
  id: string;
  /** kg, decimals allowed; 0 = bodyweight. */
  weight: number | null;
  /** Whole number ≥ 1. */
  reps: number | null;
};

/** An exercise inside a template or workout; array order = display order. */
export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  /** Workouts only; templates never store a variation. */
  variationId: string | null;
  /** Rest after this exercise's sets, in seconds; null = the default rest. */
  restSeconds: number | null;
  sets: SetEntry[];
};

export type Template = {
  id: string;
  name: string;
  /** Rest between sets unless an exercise overrides it (0–600 s, 0 = none). */
  defaultRestSeconds: number;
  exercises: WorkoutExercise[];
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
};

export type Workout = {
  id: string;
  startedAt: string;
  finishedAt: string;
  templateId: string | null;
  /** Rest between sets unless an exercise overrides it (0–600 s, 0 = none). */
  defaultRestSeconds: number;
  exercises: WorkoutExercise[];
};

/**
 * A set in the active workout: the numbers as typed (text, so a half-typed
 * "62." survives a tab switch or a reload) and its tick. Parsed into numbers
 * only when the workout is finished.
 */
export type ActiveSetEntry = {
  id: string;
  weight: string;
  reps: string;
  /** Ticked as done. Only possible with a valid weight and reps. */
  done: boolean;
};

export type ActiveWorkoutExercise = Omit<WorkoutExercise, "sets"> & {
  sets: ActiveSetEntry[];
};

/**
 * The rest countdown in the active workout, started by ticking a set. It's
 * an end time, not a running clock, so it survives a reload.
 */
export type RestCountdown = {
  /** When the rest is over (ISO timestamp). */
  endsAt: string;
  /** Its full length in seconds (+15s included), for the progress line. */
  seconds: number;
};

/** The one workout in progress (`active_workouts.data`). */
export type ActiveWorkout = {
  startedAt: string;
  /** The template it was started from, if any. */
  templateId: string | null;
  /** Rest between sets unless an exercise overrides it (0–600 s, 0 = none). */
  defaultRestSeconds: number;
  exercises: ActiveWorkoutExercise[];
  /** The rest countdown, or null when none is running. */
  rest: RestCountdown | null;
};

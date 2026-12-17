import type { ActiveWorkout } from "@/lib/types";

/**
 * A copy of active-workout edits not yet saved to the database, kept in this
 * browser so they survive a sign-in after the session ran out (the sign-in
 * page unloads the store) or a reload while saves were failing.
 */
export type WorkoutBackup = {
  /** The row's version this screen's edits build on; null = no row yet. */
  version: string | null;
  workout: ActiveWorkout;
};

/** Per user: another account signing in on this browser never sees it. */
const storageKey = (userId: string) => `repbook:unsaved-workout:${userId}`;

export function readWorkoutBackup(
  userId: string,
  parseWorkout: (value: unknown) => ActiveWorkout | null,
): WorkoutBackup | null {
  try {
    const text = window.localStorage.getItem(storageKey(userId));
    return text === null ? null : parseWorkoutBackup(text, parseWorkout);
  } catch {
    return null; // Storage blocked: there's nothing to restore.
  }
}

export function writeWorkoutBackup(userId: string, backup: WorkoutBackup) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(backup));
  } catch {
    // Storage full or blocked: the edits are still on screen and retried.
  }
}

export function clearWorkoutBackup(userId: string) {
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Storage blocked: nothing was stored.
  }
}

export function parseWorkoutBackup(
  text: string,
  parseWorkout: (value: unknown) => ActiveWorkout | null,
): WorkoutBackup | null {
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object") return null;
    const { version, workout } = value as Record<string, unknown>;
    if (version !== null && typeof version !== "string") return null;
    const parsed = parseWorkout(workout);
    return parsed ? { version, workout: parsed } : null;
  } catch {
    return null;
  }
}

/**
 * The backed-up workout to put back on screen after a load, or null. Only
 * while the database row is still the version the edits were made on (or
 * still absent, for a workout never saved): if it moved, the workout was
 * saved, changed, finished or discarded since (maybe on another device), and
 * the database's copy wins.
 */
export function workoutToRestore(
  backup: WorkoutBackup | null,
  stored: { workout: ActiveWorkout | null; version: string } | null,
): ActiveWorkout | null {
  if (!backup) return null;
  if ((stored?.version ?? null) !== backup.version) return null;
  if (
    stored?.workout &&
    new Date(stored.workout.startedAt).getTime() !==
      new Date(backup.workout.startedAt).getTime()
  ) {
    return null;
  }
  return backup.workout;
}

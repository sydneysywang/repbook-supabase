// Numbers and orderings shown on screens. Pure functions, no data access.

import type { SetEntry, Template, Workout } from "@/lib/types";

/** Total number of sets across a list of exercises. */
export function setCount(exercises: readonly { sets: readonly unknown[] }[]): number {
  return exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
}

/** "3 exercises · 9 sets" (singular for one). */
export function exerciseAndSetLabel(
  exercises: readonly { sets: readonly unknown[] }[],
): string {
  const e = exercises.length;
  const s = setCount(exercises);
  return `${e} ${e === 1 ? "exercise" : "exercises"} · ${s} ${s === 1 ? "set" : "sets"}`;
}

/** Most recently used first, then most recently created. */
export function templatesByRecentUse(templates: readonly Template[]): Template[] {
  // Timestamps come from the database and from this browser in slightly
  // different ISO forms, so compare them as times, not strings.
  const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);
  return [...templates].sort(
    (a, b) =>
      time(b.lastUsedAt) - time(a.lastUsedAt) ||
      time(b.createdAt) - time(a.createdAt),
  );
}

/** A weight for display: "60", "62.5" (0 = bodyweight is still "0"). */
export function formatWeight(weight: number | null): string {
  return weight === null ? "–" : String(weight);
}

/** "45 min", "1 h 05 min" from start to finish (under a minute = "1 min"). */
export function durationLabel(startedAt: string, finishedAt: string): string {
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  const minutes = Math.max(1, Math.round((Number.isFinite(ms) ? ms : 0) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${String(m).padStart(2, "0")} min`;
}

/** Total volume: Σ weight × reps, in kg (bodyweight sets add 0). */
export function totalVolume(
  exercises: readonly { sets: readonly { weight: number | null; reps: number | null }[] }[],
): number {
  return exercises.reduce(
    (sum, exercise) =>
      sum +
      exercise.sets.reduce(
        (s, set) => s + (set.weight ?? 0) * (set.reps ?? 0),
        0,
      ),
    0,
  );
}

/** "2,450 kg" (at most one decimal). */
export function volumeLabel(kg: number): string {
  return `${kg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;
}

/**
 * "Last time" for an exercise: the sets from the newest saved workout with
 * the same exercise and the same variation (no variation only matches no
 * variation), or null when there's none.
 */
export function lastTime(
  workouts: readonly Workout[],
  exerciseId: string,
  variationId: string | null,
): { workout: Workout; sets: SetEntry[] } | null {
  let best: { workout: Workout; sets: SetEntry[] } | null = null;
  for (const workout of workouts) {
    if (best && Date.parse(workout.startedAt) <= Date.parse(best.workout.startedAt)) {
      continue;
    }
    const match = workout.exercises.find(
      (e) =>
        e.exerciseId === exerciseId &&
        (e.variationId ?? null) === (variationId ?? null) &&
        e.sets.length > 0,
    );
    if (match) best = { workout, sets: match.sets };
  }
  return best;
}

/** "Mon 3 Nov" (with the year when it isn't this year), in local time. */
export function shortDateLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

/** "Monday 3 November 2026", in local time. */
export function longDateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** "18:04" in local time. */
export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Midnight at the start of the week holding `date` (weeks start on Monday), local time. */
export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // getDay(): Sunday = 0 … Saturday = 6; days since Monday = (day + 6) % 7.
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** Midnight on the 1st of the month holding `date`, local time. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Workouts started this week (from Monday) and this calendar month, in the
 * user's local time. Workouts started after `now` (another device's clock
 * running ahead) still count in their week and month.
 */
export function weekAndMonthCounts(
  workouts: readonly Workout[],
  now = new Date(),
): { week: number; month: number } {
  const week = startOfWeek(now);
  const nextWeek = new Date(week);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const month = startOfMonth(now);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  let w = 0;
  let m = 0;
  for (const workout of workouts) {
    const t = Date.parse(workout.startedAt);
    if (t >= week.getTime() && t < nextWeek.getTime()) w++;
    if (t >= month.getTime() && t < nextMonth.getTime()) m++;
  }
  return { week: w, month: m };
}

/** The workout started most recently, or null. */
export function latestWorkout(workouts: readonly Workout[]): Workout | null {
  let latest: Workout | null = null;
  for (const workout of workouts) {
    if (!latest || Date.parse(workout.startedAt) > Date.parse(latest.startedAt)) {
      latest = workout;
    }
  }
  return latest;
}

/** A rest time as "1:30" (minutes:seconds); 0 = "off" (no timer). */
export function restLabel(seconds: number): string {
  if (seconds <= 0) return "off";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** A rest time for screen readers: "1 minute 30 seconds", "no rest timer". */
export function restSpokenLabel(seconds: number): string {
  if (seconds <= 0) return "no rest timer";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const parts = [];
  if (m) parts.push(`${m} ${m === 1 ? "minute" : "minutes"}`);
  if (s) parts.push(`${s} ${s === 1 ? "second" : "seconds"}`);
  return parts.join(" ");
}

/** One bar of the weekly chart: the Monday the week starts on, and its workouts. */
export type WeekCount = { weekStart: Date; count: number };

/**
 * Workouts started in each of the last `weeks` weeks (Monday to Sunday, local
 * time), oldest first, this week last; weeks with none count 0. Workouts
 * started after this week (another device's clock running ahead) or before
 * the first week are left out.
 */
export function weeklyWorkoutCounts(
  workouts: readonly Workout[],
  weeks: number,
  now = new Date(),
): WeekCount[] {
  const thisWeek = startOfWeek(now);
  // Step by calendar days, not 7 × 24 h, so daylight-saving changes keep
  // every boundary at local midnight.
  const counts: WeekCount[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = new Date(thisWeek);
    weekStart.setDate(weekStart.getDate() - 7 * i);
    counts.push({ weekStart, count: 0 });
  }
  const end = new Date(thisWeek);
  end.setDate(end.getDate() + 7);
  for (const workout of workouts) {
    const t = Date.parse(workout.startedAt);
    if (!Number.isFinite(t) || t >= end.getTime()) continue;
    // The last week that starts at or before the workout.
    for (let i = counts.length - 1; i >= 0; i--) {
      if (t >= counts[i].weekStart.getTime()) {
        counts[i].count++;
        break;
      }
    }
  }
  return counts;
}

/** "3 Nov": the day and short month, in local time. */
export function weekLabel(weekStart: Date): string {
  return weekStart.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

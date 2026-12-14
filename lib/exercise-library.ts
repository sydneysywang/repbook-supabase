import type { Exercise, MuscleGroup } from "@/lib/types";

// The built-in exercises (docs/features.md → "Built-in exercise library").
// Same for everyone, never in the database, never renamed or deleted.
const LIBRARY: Record<MuscleGroup, string[]> = {
  Chest: [
    "Bench Press (Barbell)",
    "Bench Press (Dumbbell)",
    "Incline Bench Press (Barbell)",
    "Incline Bench Press (Dumbbell)",
    "Chest Press Machine",
    "Chest Fly (Cable)",
    "Push-up",
  ],
  Back: [
    "Deadlift (Barbell)",
    "Bent-over Row (Barbell)",
    "Row (Dumbbell)",
    "Seated Cable Row",
    "Lat Pulldown",
    "Pull-up",
    "Assisted Pull-up Machine",
  ],
  Shoulders: [
    "Overhead Press (Barbell)",
    "Shoulder Press (Dumbbell)",
    "Shoulder Press Machine",
    "Lateral Raise (Dumbbell)",
    "Face Pull (Cable)",
  ],
  Arms: [
    "Bicep Curl (Barbell)",
    "Bicep Curl (Dumbbell)",
    "Hammer Curl (Dumbbell)",
    "Tricep Pushdown (Cable)",
    "Overhead Tricep Extension (Dumbbell)",
    "Dip",
  ],
  Legs: [
    "Squat (Barbell)",
    "Goblet Squat (Dumbbell)",
    "Leg Press Machine",
    "Romanian Deadlift (Barbell)",
    "Romanian Deadlift (Dumbbell)",
    "Leg Extension Machine",
    "Leg Curl Machine",
    "Walking Lunge (Dumbbell)",
    "Calf Raise Machine",
  ],
  Glutes: [
    "Hip Thrust (Barbell)",
    "Hip Thrust Machine",
    "Glute Bridge",
    "Hip Abduction Machine",
    "Cable Kickback",
  ],
  Core: ["Plank", "Hanging Leg Raise", "Cable Crunch"],
};

/** `builtin:` + the name lower-cased, runs of non-letters/digits → `-`. */
export function builtInId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `builtin:${slug}`;
}

export const BUILT_IN_EXERCISES: readonly Exercise[] = Object.entries(
  LIBRARY,
).flatMap(([muscleGroup, names]) =>
  names.map((name) => ({
    id: builtInId(name),
    name,
    muscleGroup: muscleGroup as MuscleGroup,
    builtIn: true,
    deleted: false,
  })),
);

export function isBuiltInId(id: string): boolean {
  return id.startsWith("builtin:");
}

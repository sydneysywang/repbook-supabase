import { describe, expect, it } from "vitest";

import type { ActiveWorkout } from "@/lib/types";
import {
  parseWorkoutBackup,
  workoutToRestore,
  type WorkoutBackup,
} from "@/lib/workout-backup";

const workout = (startedAt: string): ActiveWorkout => ({
  startedAt,
  templateId: null,
  defaultRestSeconds: 90,
  exercises: [],
  rest: null,
});

// Stands in for db.parseActiveWorkout.
const parse = (value: unknown) =>
  value && typeof value === "object" && "startedAt" in value
    ? (value as ActiveWorkout)
    : null;

const start = "2026-12-17T10:00:00.000Z";
const backup = (version: string | null): WorkoutBackup => ({
  version,
  workout: workout(start),
});

describe("workoutToRestore", () => {
  it("restores edits made on the row's current version", () => {
    expect(
      workoutToRestore(backup("v1"), { workout: workout(start), version: "v1" }),
    ).toEqual(workout(start));
  });

  it("restores a workout whose first save never went through", () => {
    expect(workoutToRestore(backup(null), null)).toEqual(workout(start));
  });

  it("matches the same start written differently", () => {
    expect(
      workoutToRestore(backup("v1"), {
        workout: workout("2026-12-17T10:00:00+00:00"),
        version: "v1",
      }),
    ).toEqual(workout(start));
  });

  it("keeps the database's copy once the row has moved on", () => {
    // Saved, or changed on another device since.
    expect(
      workoutToRestore(backup("v1"), { workout: workout(start), version: "v2" }),
    ).toBeNull();
    // Finished or discarded since.
    expect(workoutToRestore(backup("v1"), null)).toBeNull();
    // Another device started one meanwhile.
    expect(
      workoutToRestore(backup(null), { workout: workout(start), version: "v1" }),
    ).toBeNull();
  });

  it("doesn't restore over a different workout", () => {
    expect(
      workoutToRestore(backup("v1"), {
        workout: workout("2026-12-18T10:00:00.000Z"),
        version: "v1",
      }),
    ).toBeNull();
  });

  it("does nothing without a backup", () => {
    expect(
      workoutToRestore(null, { workout: workout(start), version: "v1" }),
    ).toBeNull();
  });
});

describe("parseWorkoutBackup", () => {
  it("reads back what was stored", () => {
    expect(parseWorkoutBackup(JSON.stringify(backup("v1")), parse)).toEqual(
      backup("v1"),
    );
    expect(parseWorkoutBackup(JSON.stringify(backup(null)), parse)).toEqual(
      backup(null),
    );
  });

  it("ignores anything unreadable", () => {
    expect(parseWorkoutBackup("not json", parse)).toBeNull();
    expect(parseWorkoutBackup("null", parse)).toBeNull();
    expect(
      parseWorkoutBackup(JSON.stringify({ version: 3, workout: {} }), parse),
    ).toBeNull();
    expect(
      parseWorkoutBackup(JSON.stringify({ version: "v1", workout: 1 }), parse),
    ).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { weeklyWorkoutCounts } from "@/lib/summary";
import type { Workout } from "@/lib/types";

// Dates are built with local-time constructors, so these pass in any time zone.

function workoutAt(start: Date): Workout {
  return {
    id: crypto.randomUUID(),
    startedAt: start.toISOString(),
    finishedAt: new Date(start.getTime() + 60 * 60_000).toISOString(),
    templateId: null,
    defaultRestSeconds: 90,
    exercises: [],
  };
}

/** Wednesday 16 December 2026, noon local time. */
const NOW = new Date(2026, 11, 16, 12, 0);

describe("weeklyWorkoutCounts", () => {
  it("has 12 Monday-midnight weeks, oldest first, this week last", () => {
    const weeks = weeklyWorkoutCounts([], 12, NOW);
    expect(weeks).toHaveLength(12);
    expect(weeks[11].weekStart).toEqual(new Date(2026, 11, 14));
    expect(weeks[0].weekStart).toEqual(new Date(2026, 8, 28));
    for (const [i, week] of weeks.entries()) {
      expect(week.weekStart.getDay()).toBe(1);
      expect(week.weekStart.getHours()).toBe(0);
      expect(week.weekStart.getMinutes()).toBe(0);
      if (i > 0) {
        const previous = new Date(weeks[i - 1].weekStart);
        previous.setDate(previous.getDate() + 7);
        expect(week.weekStart).toEqual(previous);
      }
    }
  });

  it("counts 0 in every week for an empty history", () => {
    const weeks = weeklyWorkoutCounts([], 12, NOW);
    expect(weeks.map((w) => w.count)).toEqual(Array(12).fill(0));
  });

  it("puts Monday 00:00 in its own week and Sunday 23:59 in the week before", () => {
    const weeks = weeklyWorkoutCounts(
      [
        workoutAt(new Date(2026, 11, 14, 0, 0)),
        workoutAt(new Date(2026, 11, 13, 23, 59, 59, 999)),
        workoutAt(new Date(2026, 11, 13, 8, 0)),
      ],
      12,
      NOW,
    );
    expect(weeks[11].count).toBe(1);
    expect(weeks[10].count).toBe(2);
  });

  it("treats Sunday as the end of the week, not the start", () => {
    const sunday = new Date(2026, 11, 20, 18, 0);
    const weeks = weeklyWorkoutCounts([workoutAt(sunday)], 12, sunday);
    expect(weeks[11].weekStart).toEqual(new Date(2026, 11, 14));
    expect(weeks[11].count).toBe(1);
  });

  it("counts a workout later this week (another device's clock ahead)", () => {
    const weeks = weeklyWorkoutCounts(
      [workoutAt(new Date(2026, 11, 20, 23, 0))],
      12,
      NOW,
    );
    expect(weeks[11].count).toBe(1);
  });

  it("leaves out workouts after this week and before the first week", () => {
    const weeks = weeklyWorkoutCounts(
      [
        workoutAt(new Date(2026, 11, 21, 0, 0)),
        workoutAt(new Date(2026, 8, 27, 23, 59)),
      ],
      12,
      NOW,
    );
    expect(weeks.reduce((sum, w) => sum + w.count, 0)).toBe(0);
  });

  it("counts a workout at the very start of the first week", () => {
    const weeks = weeklyWorkoutCounts(
      [workoutAt(new Date(2026, 8, 28, 0, 0))],
      12,
      NOW,
    );
    expect(weeks[0].count).toBe(1);
  });

  it("skips workouts with an unreadable date", () => {
    const broken = { ...workoutAt(NOW), startedAt: "not a date" };
    const weeks = weeklyWorkoutCounts([broken], 12, NOW);
    expect(weeks.reduce((sum, w) => sum + w.count, 0)).toBe(0);
  });

  it("keeps week starts at local midnight across daylight-saving changes", () => {
    // 12 weeks back from mid-April covers the March change in Europe and the US.
    const weeks = weeklyWorkoutCounts([], 12, new Date(2026, 3, 15, 12, 0));
    for (const week of weeks) {
      expect(week.weekStart.getDay()).toBe(1);
      expect(week.weekStart.getHours()).toBe(0);
    }
  });
});

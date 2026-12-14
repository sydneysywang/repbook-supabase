"use client";

import { useStore } from "@/lib/store";
import { formatWeight, lastTime, shortDateLabel } from "@/lib/summary";

/**
 * "Last time" under an exercise in the active workout: the sets from the
 * newest saved workout with the same exercise and the same variation (no
 * variation only matches no variation).
 */
export function LastTimeHint({
  exerciseId,
  variationId,
}: {
  exerciseId: string;
  variationId: string | null;
}) {
  const { workouts } = useStore();
  const last = lastTime(workouts, exerciseId, variationId);
  if (!last) {
    return (
      <p className="text-sm text-muted-foreground">
        Last time: nothing logged yet
        {variationId ? " with this variation" : ""}
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-medium text-foreground">
        Last time · {shortDateLabel(last.workout.startedAt)}:
      </span>{" "}
      <span className="tabular-nums">
        {last.sets
          .map((set) => `${formatWeight(set.weight)} kg × ${set.reps ?? "–"}`)
          .join(" · ")}
      </span>
    </p>
  );
}

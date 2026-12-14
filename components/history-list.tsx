"use client";

import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { WeeklyChart } from "@/components/weekly-chart";
import { DataGate } from "@/components/store-problem";
import { useStore } from "@/lib/store";
import {
  durationLabel,
  exerciseAndSetLabel,
  shortDateLabel,
  totalVolume,
  volumeLabel,
} from "@/lib/summary";

/**
 * /history: past workouts, newest first. Each row: date, duration, number
 * of exercises and sets, total volume; opens the workout. Above the list,
 * the workouts-per-week chart (replaced by the empty state with no workouts).
 */
export function HistoryList() {
  return (
    <DataGate>
      <HistoryListBody />
    </DataGate>
  );
}

function HistoryListBody() {
  const { workouts } = useStore();

  if (workouts.length === 0) {
    return (
      <EmptyState
        title="No workouts yet — start your first one"
        description="Finished workouts show up here, newest first."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <WeeklyChart workouts={workouts} />
      <ul className="border-t border-foreground/15">
        {workouts.map((workout) => (
          <li key={workout.id} className="border-b border-foreground/15">
            <Link
              href={`/history/${workout.id}`}
              className="flex min-h-14 flex-col justify-center gap-0.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">
                  {shortDateLabel(workout.startedAt)}
                </span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {durationLabel(workout.startedAt, workout.finishedAt)}
                </span>
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">
                {exerciseAndSetLabel(workout.exercises)} ·{" "}
                {volumeLabel(totalVolume(workout.exercises))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

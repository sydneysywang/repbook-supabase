"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import {
  durationLabel,
  exerciseAndSetLabel,
  latestWorkout,
  shortDateLabel,
  templatesByRecentUse,
  timeLabel,
  totalVolume,
  volumeLabel,
  weekAndMonthCounts,
} from "@/lib/summary";
import type { Workout } from "@/lib/types";
import { useToday } from "@/lib/use-today";

/** How many templates Home offers as one-tap starts. */
const QUICK_STARTS = 3;

/**
 * Home: Start (or Resume), up to 3 template quick-starts, this week's and
 * this month's workout counts, and the last workout.
 */
export function HomeScreen() {
  const { activeWorkout, load } = useStore();
  return (
    <>
      <PageHeader
        title={
          load.status === "ready" && activeWorkout
            ? "Workout in progress"
            : "Ready to train?"
        }
      />
      <DataGate>
        <HomeBody />
      </DataGate>
    </>
  );
}

function HomeBody() {
  const store = useStore();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  // A failed-start message is short-lived UI.
  useLayoutEffect(() => () => setError(null), []);
  // Re-render when the local date changes, so the counts roll over at
  // midnight (Monday starts a new week) even if Home stays open.
  useToday();

  const start = (templateId?: string) => {
    const result = store.startWorkout(templateId);
    setError(result.ok ? null : result.error);
    if (result.ok) router.push("/workout");
  };

  const active = store.activeWorkout;
  const templates = templatesByRecentUse(store.templates).slice(0, QUICK_STARTS);
  const counts = weekAndMonthCounts(store.workouts);
  const last = latestWorkout(store.workouts);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        {active ? (
          <>
            <Button asChild size="lg" className="self-stretch sm:self-start sm:min-w-64">
              <Link href="/workout">Resume workout</Link>
            </Button>
            <p className="text-sm tabular-nums text-muted-foreground">
              Started {timeLabel(active.startedAt)} ·{" "}
              {exerciseAndSetLabel(active.exercises)}
            </p>
          </>
        ) : (
          <Button
            size="lg"
            className="self-stretch sm:self-start sm:min-w-64"
            onClick={() => start()}
          >
            Start workout
          </Button>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 border-y border-foreground/15">
        <div className="flex flex-col gap-1 py-4 pr-4">
          <dt className="text-sm text-muted-foreground">This week</dt>
          <dd className="text-3xl font-bold tabular-nums">{counts.week}</dd>
        </div>
        <div className="flex flex-col gap-1 border-l border-foreground/15 py-4 pl-4">
          <dt className="text-sm text-muted-foreground">This month</dt>
          <dd className="text-3xl font-bold tabular-nums">{counts.month}</dd>
        </div>
      </dl>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <SectionHeading>Templates</SectionHeading>
          {store.templates.length > 0 && (
            <Link
              href="/templates"
              className="text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              All templates →
            </Link>
          )}
        </div>
        {templates.length === 0 ? (
          <EmptyState
            title="No templates yet"
            description="Save a routine you repeat, then start it here in one tap."
          >
            <Button variant="outline" asChild>
              <Link href="/templates/new">New template</Link>
            </Button>
          </EmptyState>
        ) : (
          <>
            <ul className="border-t border-foreground/15">
              {templates.map((template) => (
                <li
                  key={template.id}
                  className="flex items-center gap-3 border-b border-foreground/15 py-2"
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{template.name}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {exerciseAndSetLabel(template.exercises)}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={active !== null}
                    onClick={() => start(template.id)}
                    aria-label={`Start ${template.name}`}
                  >
                    Start
                  </Button>
                </li>
              ))}
            </ul>
            {active && (
              <p className="text-sm text-muted-foreground">
                Finish or discard the workout in progress to start another.
              </p>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading>Last workout</SectionHeading>
        {last ? (
          <LastWorkout workout={last} />
        ) : (
          <EmptyState
            title="No workouts yet — start your first one"
            description="Your last workout and your weekly count show up here."
          />
        )}
      </section>
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-bold">
      <span aria-hidden="true" className="mr-2">
        ✱
      </span>
      {children}
    </h2>
  );
}

/** The newest workout: date, duration, totals and its exercises; opens it. */
function LastWorkout({ workout }: { workout: Workout }) {
  const store = useStore();
  const names = workout.exercises.map(
    (e) => store.exerciseById(e.exerciseId)?.name ?? "Exercise",
  );
  return (
    <Link
      href={`/history/${workout.id}`}
      className="flex min-h-14 flex-col justify-center gap-0.5 border-y border-foreground/15 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{shortDateLabel(workout.startedAt)}</span>
        <span className="text-sm tabular-nums text-muted-foreground">
          {durationLabel(workout.startedAt, workout.finishedAt)}
        </span>
      </span>
      <span className="text-sm tabular-nums text-muted-foreground">
        {exerciseAndSetLabel(workout.exercises)} ·{" "}
        {volumeLabel(totalVolume(workout.exercises))}
      </span>
      {names.length > 0 && (
        <span className="truncate text-sm">{names.join(", ")}</span>
      )}
    </Link>
  );
}

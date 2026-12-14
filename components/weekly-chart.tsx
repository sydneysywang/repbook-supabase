"use client";

import { useId } from "react";

import { weekLabel, weeklyWorkoutCounts } from "@/lib/summary";
import type { Workout } from "@/lib/types";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

/** How many weeks the chart shows. */
const WEEKS = 12;
/** Chart height and the bands for the count (above) and week label (below), in px. */
const HEIGHT = 148;
const TOP = 22;
const BOTTOM = 24;
const BAR_AREA = HEIGHT - TOP - BOTTOM;
/** The tallest bar stands for at least this many workouts, so one isn't a wall. */
const MIN_SCALE = 3;

/**
 * Workouts per week, last 12 weeks (top of History): one bar per Monday
 * week, oldest on the left, this week in the glow gradient. Inline SVG laid
 * out in percentages, so it fills the column at any width while the text
 * stays its real size. Screen readers get the numbers as text.
 */
export function WeeklyChart({ workouts }: { workouts: readonly Workout[] }) {
  // Re-render on a new day, so a Monday starts a new bar even if the page stays open.
  useToday();
  const gradientId = `week-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const headingId = `${gradientId}-heading`;

  const weeks = weeklyWorkoutCounts(workouts, WEEKS);
  const scale = Math.max(MIN_SCALE, ...weeks.map((w) => w.count));
  const slot = 100 / weeks.length;
  const last = weeks.length - 1;

  const summary =
    `Workouts per week, last ${weeks.length} weeks: ` +
    weeks
      .map((w, i) =>
        i === last
          ? `this week (${weekLabel(w.weekStart)}): ${w.count}`
          : `${weekLabel(w.weekStart)}: ${w.count}`,
      )
      .join(", ") +
    ".";

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="font-bold">
        <span aria-hidden="true" className="mr-2">
          ✱
        </span>
        Workouts per week
      </h2>
      <p className="sr-only">{summary}</p>
      <svg
        aria-hidden="true"
        width="100%"
        height={HEIGHT}
        className="block overflow-visible text-xs tabular-nums"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="hsl(var(--glow-orange))" />
            <stop offset="40%" stopColor="hsl(var(--glow-coral))" />
            <stop offset="75%" stopColor="hsl(var(--glow-magenta))" />
            <stop offset="100%" stopColor="hsl(var(--glow-purple))" />
          </linearGradient>
        </defs>
        {/* Baseline */}
        <line
          x1="0"
          x2="100%"
          y1={TOP + BAR_AREA + 0.5}
          y2={TOP + BAR_AREA + 0.5}
          className="stroke-foreground/15"
        />
        {weeks.map((week, i) => {
          const current = i === last;
          // Empty weeks keep a 2px stub, so every week has a mark.
          const h = week.count ? Math.max(4, (week.count / scale) * BAR_AREA) : 2;
          const center = `${slot * (i + 0.5)}%`;
          // At phone width every other week label is left out (counting back
          // from this week), so the labels don't collide.
          const labelHidden = (last - i) % 2 === 1;
          return (
            <g key={week.weekStart.getTime()}>
              <rect
                x={`${slot * (i + 0.2)}%`}
                width={`${slot * 0.6}%`}
                y={TOP + BAR_AREA - h}
                height={h}
                rx="2"
                fill={current && week.count ? `url(#${gradientId})` : undefined}
                className={cn(
                  !(current && week.count) &&
                    (week.count ? "fill-foreground/25" : "fill-foreground/15"),
                )}
              />
              <text
                x={center}
                y={TOP + BAR_AREA - h - 6}
                textAnchor="middle"
                className={cn(
                  current ? "fill-foreground font-bold" : "fill-muted-foreground",
                )}
              >
                {week.count}
              </text>
              <text
                x={center}
                y={HEIGHT - 6}
                textAnchor="middle"
                className={cn(
                  current ? "fill-foreground font-bold" : "fill-muted-foreground",
                  labelHidden && "hidden sm:inline",
                )}
              >
                {weekLabel(week.weekStart)}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}

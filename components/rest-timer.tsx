"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { restLabel, restSpokenLabel } from "@/lib/summary";
import type { RestCountdown } from "@/lib/types";
import { cn } from "@/lib/utils";

/** After the rest is over, "Rest done" stays this long, then the bar hides. */
const DONE_SHOWN_MS = 60_000;
/** How often the countdown redraws. */
const TICK_MS = 250;
/** Zero noticed later than this (e.g. the app opened after it) doesn't vibrate. */
const VIBRATE_WITHIN_MS = 2_000;

/**
 * True while the rest timer bar is on screen: from the tick until a minute
 * after zero. The app shell uses it to show the bar and make room for it.
 */
export function useRestTimerShown(rest: RestCountdown | null): boolean {
  const hideAt = rest ? Date.parse(rest.endsAt) + DONE_SHOWN_MS : null;
  // The hide time that has passed (a reload long after it starts hidden).
  const [passed, setPassed] = useState<number | null>(() =>
    hideAt !== null && Date.now() >= hideAt ? hideAt : null,
  );
  useEffect(() => {
    if (hideAt === null) return;
    const id = setTimeout(
      () => setPassed(hideAt),
      Math.max(0, hideAt - Date.now()),
    );
    return () => clearTimeout(id);
  }, [hideAt]);
  return hideAt !== null && passed !== hideAt;
}

/**
 * The rest countdown bar (DESIGN.md → Rest timer bar), drawn by the app shell
 * on every signed-in page: pinned above the dock on a phone and at the bottom
 * of the column on a laptop, above the resume bar when that shows. It counts
 * down to the stored end time, so a reload carries on from the right second.
 * At zero: "Rest done", the line pulses once and the phone vibrates (where
 * the browser supports it, and only if the countdown was running when it
 * reached zero). Show it while `useRestTimerShown` says so.
 */
export function RestTimer({
  rest,
  aboveResumeBar,
  onAdd,
  onSkip,
}: {
  rest: RestCountdown;
  /** The "Workout in progress" bar shows too: sit above it. */
  aboveResumeBar: boolean;
  onAdd: () => void;
  onSkip: () => void;
}) {
  const now = useNow(TICK_MS);
  const endsAt = Date.parse(rest.endsAt);
  const leftMs = Math.max(0, endsAt - now);
  const over = leftMs === 0;

  // Vibrate once when this countdown reaches zero while running: not when
  // the app is opened (or the browser tab woken) after it ended.
  const watched = useRef<string | null>(null);
  useEffect(() => {
    if (!over) {
      watched.current = rest.endsAt;
    } else if (watched.current === rest.endsAt) {
      watched.current = null;
      if (Date.now() - endsAt < VIBRATE_WITHIN_MS) {
        navigator.vibrate?.([200, 100, 200]);
      }
    }
  }, [over, rest.endsAt, endsAt]);

  const leftSeconds = Math.ceil(leftMs / 1000);
  const fraction = Math.min(1, leftMs / (rest.seconds * 1000));

  return (
    <section
      aria-label="Rest timer"
      className={cn(
        "dock-shadow fixed inset-x-3 z-40 mx-auto max-w-[640px] overflow-hidden rounded border border-foreground/10 bg-dock/85 backdrop-blur-md dark:border-foreground/5 dark:bg-dock md:inset-x-6",
        // Phone: above the dock (and its resume row). Laptop: at the bottom
        // of the column, or above the floating resume bar.
        aboveResumeBar
          ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+7rem)] md:bottom-[4.75rem]"
          : "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.25rem)] md:bottom-6",
      )}
    >
      <div className="flex items-center gap-3 py-2 pl-4 pr-2">
        <div className="flex min-w-0 flex-1 flex-col">
          {over ? (
            <span className="py-1 text-2xl font-bold leading-tight tracking-tight">
              Rest done
            </span>
          ) : (
            <>
              <span className="text-xs font-medium text-muted-foreground">
                Rest
              </span>
              <span
                className="text-3xl font-bold leading-tight tracking-tight tabular-nums"
                aria-hidden="true"
              >
                {restLabel(leftSeconds)}
              </span>
              <span className="sr-only">
                {restSpokenLabel(leftSeconds)} of rest left
              </span>
            </>
          )}
          {/* Announced once when it ends, not every second. */}
          <span className="sr-only" aria-live="polite">
            {over ? "Rest done" : ""}
          </span>
        </div>
        <Button
          variant="outline"
          className="tabular-nums"
          onClick={onAdd}
          aria-label="Add 15 seconds of rest"
        >
          +15s
        </Button>
        <Button
          variant="outline"
          onClick={onSkip}
          aria-label={over ? "Close rest timer" : "Skip rest"}
        >
          {over ? "Close" : "Skip"}
        </Button>
      </div>
      <div aria-hidden="true" className="h-1 bg-foreground/10">
        {over ? (
          // A fresh element at zero, so the pulse plays once.
          <div key="done" className="glow-strip rest-pulse h-full w-full" />
        ) : (
          <div
            key="running"
            className="glow-strip h-full w-full origin-left transition-transform ease-linear"
            style={{
              transform: `scaleX(${fraction})`,
              transitionDuration: `${TICK_MS}ms`,
            }}
          />
        )}
      </div>
    </section>
  );
}

/** The current time, redrawn every `ms`. */
function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    // Straight away, so a reload doesn't show the time at first render.
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, ms);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [ms]);
  return now;
}

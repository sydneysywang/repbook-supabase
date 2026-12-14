"use client";

import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseNumber, type DraftSet } from "@/lib/drafts";
import { cn } from "@/lib/utils";

/** The grid shared by SetRow and its column labels. */
export const SET_GRID = "grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2";
/** The same with a ✓ column at the end (active workout). */
export const TICK_SET_GRID =
  "grid grid-cols-[2rem_1fr_1fr_2.75rem_2.75rem] items-center gap-2";

/** Input ids, so a form can focus the set it outlines. */
export const setInputId = (setId: string, field: "weight" | "reps") =>
  `set-${setId}-${field}`;

/**
 * The input to focus for a set a save was blocked by: its weight, unless
 * the weight is fine (then its reps).
 */
export function problemSetInputId(
  exercises: readonly { sets: readonly DraftSet[] }[],
  setId: string,
): string {
  const set = exercises.flatMap((e) => e.sets).find((s) => s.id === setId);
  const weight = set ? parseNumber(set.weight) : null;
  const weightOk = weight !== null && Number.isFinite(weight) && weight >= 0;
  return setInputId(setId, weightOk ? "reps" : "weight");
}

/**
 * One set: number, weight (kg) then reps, and a remove ✕. `invalid`
 * outlines the row (a save was blocked by this set). With `tickable` (the
 * active workout) a ✓ button ends the row: it can be pressed once the set
 * has a valid weight and reps; a ticked row is tinted and has no ✕.
 */
export function SetRow({
  index,
  set,
  exerciseName,
  invalid = false,
  tickable = false,
  canTick = false,
  onChange,
  onRemove,
}: {
  index: number;
  set: DraftSet;
  exerciseName: string;
  invalid?: boolean;
  tickable?: boolean;
  /** Whether the set's numbers allow a tick (tickable rows only). */
  canTick?: boolean;
  onChange: (set: DraftSet) => void;
  onRemove: () => void;
}) {
  const label = `${exerciseName}, set ${index + 1}`;
  const done = tickable && set.done === true;
  return (
    <li
      className={cn(
        tickable ? TICK_SET_GRID : SET_GRID,
        "rounded py-1",
        tickable && "-mx-2 px-2 transition-colors",
        done && "bg-tick",
        invalid && "outline outline-2 outline-offset-2 outline-destructive",
      )}
    >
      <span className="text-center text-sm tabular-nums text-muted-foreground">
        {index + 1}
      </span>
      <Input
        id={setInputId(set.id, "weight")}
        inputMode="decimal"
        autoComplete="off"
        value={set.weight}
        onChange={(event) => onChange({ ...set, weight: event.target.value })}
        placeholder="kg"
        aria-label={`${label}: weight in kg`}
        aria-invalid={invalid || undefined}
        className="tabular-nums"
      />
      <Input
        id={setInputId(set.id, "reps")}
        inputMode="numeric"
        autoComplete="off"
        value={set.reps}
        onChange={(event) => onChange({ ...set, reps: event.target.value })}
        placeholder="reps"
        aria-label={`${label}: reps`}
        aria-invalid={invalid || undefined}
        className="tabular-nums"
      />
      {done ? (
        <span />
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="text-muted-foreground"
        >
          <X aria-hidden="true" strokeWidth={1.75} />
        </Button>
      )}
      {tickable && (
        <Button
          type="button"
          variant={done ? "default" : "outline"}
          size="icon"
          disabled={!done && !canTick}
          aria-pressed={done}
          onClick={() => onChange({ ...set, done: !done })}
          aria-label={`${label} done`}
          // The primary style spreads "text … →"; a lone icon is centred.
          className={cn("justify-center", !done && "border-foreground/40")}
        >
          <Check aria-hidden="true" strokeWidth={done ? 2.25 : 1.75} />
        </Button>
      )}
    </li>
  );
}

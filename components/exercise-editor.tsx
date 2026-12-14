"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Timer,
  Trash2,
} from "lucide-react";

import { ExercisePicker } from "@/components/exercise-picker";
import { LastTimeHint } from "@/components/last-time-hint";
import { RestDialog } from "@/components/rest-dialog";
import { SET_GRID, SetRow, TICK_SET_GRID } from "@/components/set-row";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VariationPicker } from "@/components/variation-picker";
import { canTick, type DraftExercise, type DraftSet } from "@/lib/drafts";
import { useStore } from "@/lib/store";
import { restLabel, restSpokenLabel } from "@/lib/summary";
import { cn } from "@/lib/utils";

/**
 * Edits a list of exercises and their sets: add an exercise (ExercisePicker),
 * remove it, add a set (copies the previous set's numbers), edit or remove
 * a set. Shared by the template form, the active workout and the past-workout
 * edit. ↑/↓ move an exercise (array order = display order); focus stays on
 * the moved exercise's button and screen readers hear its new position.
 * `problemSetId` outlines the set a save was blocked by.
 * `withVariations` adds a variation picker under each exercise name (not in
 * templates); `tickable` adds the ✓ to each set (active workout only);
 * `showLastTime` adds the "Last time" hint (active workout only).
 * `defaultRestSeconds` turns on rest overrides (active workout and template):
 * each exercise gets a ⋯ menu with "Rest time" (and Remove), and an override
 * shows as "Rest 2:00" under its name. Without it, rest overrides are kept
 * as they are and a 🗑 removes the exercise.
 */
export function ExerciseEditor({
  exercises,
  onChange,
  problemSetId,
  withVariations = false,
  tickable = false,
  showLastTime = false,
  defaultRestSeconds,
}: {
  exercises: DraftExercise[];
  onChange: (exercises: DraftExercise[]) => void;
  problemSetId?: string | null;
  withVariations?: boolean;
  tickable?: boolean;
  showLastTime?: boolean;
  defaultRestSeconds?: number;
}) {
  const { exerciseById, variationById } = useStore();
  const [picking, setPicking] = useState(false);
  /** The exercise entry whose variation is being picked. */
  const [variationFor, setVariationFor] = useState<DraftExercise | null>(null);
  /** The exercise entry whose ⋯ menu is open. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  /** The exercise entry whose rest override is being set. */
  const [restFor, setRestFor] = useState<string | null>(null);
  /** "Rest time" picked in a ⋯ menu: opened once the menu has closed. */
  const pendingRest = useRef<string | null>(null);
  const withRest = defaultRestSeconds !== undefined;

  const rootRef = useRef<HTMLDivElement>(null);
  /** Screen-reader announcement of the last move (polite live region). */
  const announceRef = useRef<HTMLParagraphElement>(null);
  /** The move in flight: focus its button once the list shows it moved. */
  const pendingMove = useRef<{
    id: string;
    dir: "up" | "down";
    to: number;
  } | null>(null);

  // Open pickers, ⋯ menus and move announcements are short-lived UI: clear
  // them when the page is hidden.
  useLayoutEffect(
    () => () => {
      setPicking(false);
      setVariationFor(null);
      setMenuFor(null);
      setRestFor(null);
      pendingRest.current = null;
      pendingMove.current = null;
      if (announceRef.current) announceRef.current.textContent = "";
    },
    [],
  );

  // Gone (e.g. removed on another device): the dialog closes.
  const restExercise = restFor
    ? exercises.find((e) => e.id === restFor)
    : undefined;

  const update = (id: string, change: (e: DraftExercise) => DraftExercise) =>
    onChange(exercises.map((e) => (e.id === id ? change(e) : e)));

  const move = (index: number, dir: "up" | "down") => {
    const to = dir === "up" ? index - 1 : index + 1;
    if (to < 0 || to >= exercises.length) return;
    const next = [...exercises];
    [next[index], next[to]] = [next[to], next[index]];
    pendingMove.current = { id: exercises[index].id, dir, to };
    onChange(next);
  };

  // Runs after every render. The first render after a move either shows it
  // (focus + announce) or doesn't (the change wasn't applied): either way the
  // pending move ends here, so a later edit can never pull focus.
  // React moves the <li> in the DOM, which drops focus: put it back on the
  // same button, or on the other one if this one is now disabled (top/bottom).
  useLayoutEffect(() => {
    const target = pendingMove.current;
    if (!target) return;
    pendingMove.current = null;
    if (exercises[target.to]?.id !== target.id) return;
    const find = (dir: string) =>
      rootRef.current?.querySelector<HTMLButtonElement>(
        `[data-move="${target.id}:${dir}"]`,
      );
    const same = find(target.dir);
    (same && !same.disabled
      ? same
      : find(target.dir === "up" ? "down" : "up")
    )?.focus();
    if (announceRef.current) {
      const name =
        exerciseById(exercises[target.to].exerciseId)?.name ?? "Exercise";
      announceRef.current.textContent = `${name} moved to position ${target.to + 1} of ${exercises.length}`;
    }
  });

  return (
    <div ref={rootRef} className="flex flex-col gap-8">
      <p ref={announceRef} aria-live="polite" className="sr-only" />
      {exercises.length === 0 && (
        <p className="text-muted-foreground">
          No exercises yet. Add the first one.
        </p>
      )}
      <ol className="flex flex-col gap-8">
        {exercises.map((exercise, exerciseIndex) => {
          const name = exerciseById(exercise.exerciseId)?.name ?? "Exercise";
          // A deleted variation keeps its name here (soft delete).
          const variation = exercise.variationId
            ? variationById(exercise.variationId)
            : undefined;
          return (
            <li
              key={exercise.id}
              className="flex flex-col gap-2 border-t border-foreground/15 pt-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold">{name}</h3>
                <div className="-mr-2 flex shrink-0 items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-move={`${exercise.id}:up`}
                    disabled={exerciseIndex === 0}
                    onClick={() => move(exerciseIndex, "up")}
                    aria-label={`Move ${name} up`}
                    className="text-muted-foreground"
                  >
                    <ArrowUp aria-hidden="true" strokeWidth={1.75} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-move={`${exercise.id}:down`}
                    disabled={exerciseIndex === exercises.length - 1}
                    onClick={() => move(exerciseIndex, "down")}
                    aria-label={`Move ${name} down`}
                    className="text-muted-foreground"
                  >
                    <ArrowDown aria-hidden="true" strokeWidth={1.75} />
                  </Button>
                  {withRest ? (
                    <DropdownMenu
                      modal={false}
                      open={menuFor === exercise.id}
                      onOpenChange={(open) =>
                        setMenuFor(open ? exercise.id : null)
                      }
                    >
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-more={exercise.id}
                          aria-label={`More for ${name}`}
                          className="text-muted-foreground"
                        >
                          <MoreHorizontal aria-hidden="true" strokeWidth={1.75} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        onCloseAutoFocus={(event) => {
                          const id = pendingRest.current;
                          if (!id) return;
                          // Focus the ⋯ first, so the dialog returns there.
                          pendingRest.current = null;
                          event.preventDefault();
                          rootRef.current
                            ?.querySelector<HTMLButtonElement>(
                              `[data-more="${id}"]`,
                            )
                            ?.focus();
                          setRestFor(id);
                        }}
                      >
                        <DropdownMenuItem
                          className="min-h-11"
                          onSelect={() => {
                            pendingRest.current = exercise.id;
                          }}
                        >
                          <Timer aria-hidden="true" strokeWidth={1.75} />
                          Rest time
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="min-h-11 text-destructive focus:text-destructive"
                          onSelect={() =>
                            onChange(
                              exercises.filter((e) => e.id !== exercise.id),
                            )
                          }
                        >
                          <Trash2 aria-hidden="true" strokeWidth={1.75} />
                          Remove exercise
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange(exercises.filter((e) => e.id !== exercise.id))
                      }
                      aria-label={`Remove ${name}`}
                      className="text-muted-foreground"
                    >
                      <Trash2 aria-hidden="true" strokeWidth={1.75} />
                    </Button>
                  )}
                </div>
              </div>

              {withRest && exercise.restSeconds !== null && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRestFor(exercise.id)}
                  aria-label={`Rest for ${name}: ${restSpokenLabel(exercise.restSeconds)}. Change`}
                  className="-ml-3 -mt-2 self-start tabular-nums text-muted-foreground"
                >
                  <Timer aria-hidden="true" strokeWidth={1.75} />
                  Rest {restLabel(exercise.restSeconds)}
                </Button>
              )}

              {withVariations && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setVariationFor(exercise)}
                  aria-label={`Variation of ${name}: ${variation?.name ?? "none"}. Change`}
                  className={cn(
                    "-ml-3 -mt-2 self-start",
                    !variation && "text-muted-foreground",
                  )}
                >
                  {variation?.name ?? "Pick variation"}
                  <ChevronDown aria-hidden="true" strokeWidth={1.75} />
                </Button>
              )}

              {showLastTime && (
                <LastTimeHint
                  exerciseId={exercise.exerciseId}
                  variationId={exercise.variationId}
                />
              )}

              {exercise.sets.length > 0 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    tickable ? TICK_SET_GRID : SET_GRID,
                    tickable && "-mx-2 px-2",
                    "text-xs uppercase tracking-wider text-muted-foreground",
                  )}
                >
                  <span className="text-center">Set</span>
                  <span>kg</span>
                  <span>Reps</span>
                  <span />
                  {tickable && <span className="text-center">Done</span>}
                </div>
              )}
              <ol className="flex flex-col gap-1">
                {exercise.sets.map((set, index) => (
                  <SetRow
                    key={set.id}
                    index={index}
                    set={set}
                    exerciseName={name}
                    invalid={set.id === problemSetId}
                    tickable={tickable}
                    canTick={tickable && canTick(set)}
                    onChange={(next) =>
                      update(exercise.id, (e) => ({
                        ...e,
                        sets: e.sets.map((s) => (s.id === set.id ? next : s)),
                      }))
                    }
                    onRemove={() =>
                      update(exercise.id, (e) => ({
                        ...e,
                        sets: e.sets.filter((s) => s.id !== set.id),
                      }))
                    }
                  />
                ))}
              </ol>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-3 self-start"
                onClick={() =>
                  update(exercise.id, (e) => ({
                    ...e,
                    sets: [...e.sets, newSet(e.sets.at(-1))],
                  }))
                }
              >
                <Plus aria-hidden="true" strokeWidth={1.75} />
                Add set
                <span className="sr-only"> to {name}</span>
              </Button>
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => setPicking(true)}
      >
        <Plus aria-hidden="true" strokeWidth={1.75} />
        Add exercise
      </Button>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onSelect={(exerciseId) => {
          setPicking(false);
          onChange([
            ...exercises,
            {
              id: crypto.randomUUID(),
              exerciseId,
              variationId: null,
              restSeconds: null,
              sets: [newSet()],
            },
          ]);
        }}
      />

      {withVariations && variationFor && (
        <VariationPicker
          open
          onClose={() => setVariationFor(null)}
          exerciseId={variationFor.exerciseId}
          selectedId={
            exercises.find((e) => e.id === variationFor.id)?.variationId ?? null
          }
          onSelect={(variationId) => {
            const id = variationFor.id;
            setVariationFor(null);
            update(id, (e) => ({ ...e, variationId }));
          }}
        />
      )}
      {withRest && restExercise && (
        <RestDialog
          open
          onClose={() => setRestFor(null)}
          title={`Rest for ${
            exerciseById(restExercise.exerciseId)?.name ?? "exercise"
          }`}
          value={restExercise.restSeconds}
          defaultSeconds={defaultRestSeconds}
          onSave={(restSeconds) => {
            update(restExercise.id, (e) => ({ ...e, restSeconds }));
            return null;
          }}
        />
      )}
    </div>
  );
}

/** A new set: a copy of the previous set's numbers, or empty; never ticked. */
function newSet(previous?: DraftSet): DraftSet {
  return {
    id: crypto.randomUUID(),
    weight: previous?.weight ?? "",
    reps: previous?.reps ?? "",
  };
}

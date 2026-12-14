"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { Dialog } from "@/components/dialog";
import { ExerciseEditor } from "@/components/exercise-editor";
import { useLeaveGuard } from "@/components/leave-guard";
import { NotFoundMessage } from "@/components/not-found-message";
import { PageHeader } from "@/components/page-header";
import { problemSetInputId } from "@/components/set-row";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import {
  fromDraftSet,
  sameDraft,
  toDraftExercises,
  useDraft,
  type DraftExercise,
} from "@/lib/drafts";
import { useStore } from "@/lib/store";
import {
  durationLabel,
  exerciseAndSetLabel,
  formatWeight,
  longDateLabel,
  restLabel,
  timeLabel,
  totalVolume,
  volumeLabel,
} from "@/lib/summary";
import type { Workout } from "@/lib/types";

/**
 * /history/[id]: one past workout with every exercise, variation and set.
 * Edit in place (exercises, variations, sets, order; not the date or
 * times) and delete (asks first).
 */
export function WorkoutDetail({ workoutId }: { workoutId: string }) {
  return (
    <DataGate>
      <WorkoutDetailBody workoutId={workoutId} />
    </DataGate>
  );
}

/** Unsaved edits to a past workout. */
type WorkoutDraft = { exercises: DraftExercise[] };

/** A blocked save: the message and the set to outline. */
type Problem = { message: string; setId?: string };

function WorkoutDetailBody({ workoutId }: { workoutId: string }) {
  const store = useStore();
  const router = useRouter();

  // The draft holds unsaved edits only; with none, the page shows the latest
  // saved workout, so it's never stale after a change elsewhere.
  const [draft, setDraft, restoreDraft] = useDraft<WorkoutDraft>(
    `workout:${workoutId}`,
  );
  /** Edit mode opened, with no edits yet. */
  const [editOpen, setEditOpen] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** After Save: the write is running, or has reached the database. */
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved" | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  /** Why Delete didn't go ahead (shown outside the edit form). */
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Just deleted here: show nothing (not "not found") while leaving.
  const [leaving, setLeaving] = useState(false);

  // Short-lived UI, reset when the page is hidden. Edit mode with no edits
  // closes too; unsaved edits stay (they're the user's work).
  useLayoutEffect(
    () => () => {
      setEditOpen(false);
      setProblem(null);
      setSaveStatus(null);
      setDeleting(false);
      setDeleteError(null);
      setLeaving(false);
    },
    [],
  );

  const workout = store.workouts.find((w) => w.id === workoutId);
  // Edits to a workout deleted elsewhere have nowhere to go: don't guard
  // the not-found page with them (its links would ask a hidden dialog).
  const dirty = draft !== null && workout !== undefined;
  const editing = editOpen || dirty;

  const endEdit = () => {
    setDraft(null);
    setEditOpen(false);
    setProblem(null);
  };
  const { requestDiscard, dialog } = useLeaveGuard({
    dirty,
    onDiscard: endEdit,
  });

  if (!workout) {
    if (leaving) return null;
    return (
      <NotFoundMessage
        title="Workout not found"
        description="It doesn't exist, or it has been deleted."
      />
    );
  }

  const base = toDraftExercises(workout.exercises);
  const exercises = draft?.exercises ?? base;

  const change = (next: DraftExercise[]) => {
    // Back to the saved version = no unsaved edits.
    setDraft(sameDraft(next, base) ? null : { exercises: next });
    setProblem(null);
    setSaveStatus(null);
  };

  const onSave = () => {
    const edits = draft;
    // Before the call: an unchanged workout reports saved straight away.
    setSaveStatus("saving");
    const result = store.updateSavedWorkout(
      workout.id,
      exercises.map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        variationId: exercise.variationId,
        restSeconds: exercise.restSeconds,
        sets: exercise.sets.map(fromDraftSet),
      })),
      // If the save fails (even after leaving), the edits come back.
      {
        onSaveFailed: () => {
          setSaveStatus(null);
          if (edits) restoreDraft(edits);
        },
        onSaved: () =>
          setSaveStatus((status) => (status === "saving" ? "saved" : status)),
      },
    );
    if (!result.ok) {
      setSaveStatus(null);
      setProblem({ message: result.error, setId: result.setId });
      if (result.setId) {
        const id = problemSetInputId(exercises, result.setId);
        requestAnimationFrame(() => document.getElementById(id)?.focus());
      }
      return;
    }
    // The draft is done: the page shows the saved workout.
    endEdit();
  };

  return (
    <>
      <WorkoutHeader workout={workout} editing={editing} dirty={dirty} />

      {editing ? (
        <form
          className="flex flex-col gap-8"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <ExerciseEditor
            exercises={exercises}
            onChange={change}
            problemSetId={problem?.setId}
            withVariations
          />
          <div className="flex flex-col gap-3 border-t border-foreground/15 pt-6">
            {problem && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {problem.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="min-w-40">
                Save workout
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => requestDiscard(() => {})}
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-10 flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-w-40"
                onClick={() => {
                  setEditOpen(true);
                  setSaveStatus(null);
                  setDeleteError(null);
                }}
              >
                <span className="flex items-center gap-2">
                  <Pencil aria-hidden="true" strokeWidth={1.75} />
                  Edit
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDeleting(true);
                  setDeleteError(null);
                }}
              >
                <Trash2 aria-hidden="true" strokeWidth={1.75} />
                Delete
              </Button>
            </div>
            {saveStatus && (
              <p role="status" className="text-sm">
                {saveStatus === "saving" ? "Saving…" : "Changes saved."}
              </p>
            )}
            {deleteError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {deleteError}
              </p>
            )}
          </div>
          <WorkoutExercises workout={workout} />
        </>
      )}

      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete workout?"
      >
        <div className="flex flex-col gap-5">
          <p>
            Delete the workout from{" "}
            <span className="font-medium">
              {longDateLabel(workout.startedAt)}
            </span>
            ? It will be removed from your history.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                const result = store.deleteSavedWorkout(workout.id);
                setDeleting(false);
                if (!result.ok) {
                  setDeleteError(result.error);
                  return;
                }
                setLeaving(true);
                setDraft(null);
                router.push("/history");
              }}
            >
              Delete
            </Button>
            <Button variant="outline" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Dialog>
      {dialog}
    </>
  );
}

/** Date as the title; times, duration and totals below. */
function WorkoutHeader({
  workout,
  editing,
  dirty,
}: {
  workout: Workout;
  editing: boolean;
  dirty: boolean;
}) {
  const { templates } = useStore();
  const template = workout.templateId
    ? templates.find((t) => t.id === workout.templateId)
    : undefined;
  return (
    <PageHeader
      title={longDateLabel(workout.startedAt)}
      description={
        <span className="flex flex-col gap-1 tabular-nums">
          <span>
            {timeLabel(workout.startedAt)}–{timeLabel(workout.finishedAt)} ·{" "}
            {durationLabel(workout.startedAt, workout.finishedAt)}
            {template && <> · from “{template.name}”</>}
          </span>
          <span>
            {editing
              ? dirty
                ? "Editing · unsaved changes"
                : "Editing"
              : `${exerciseAndSetLabel(workout.exercises)} · ${volumeLabel(
                  totalVolume(workout.exercises),
                )} · Rest ${restLabel(workout.defaultRestSeconds)}`}
          </span>
        </span>
      }
    />
  );
}

/** Every exercise, its variation and its sets (read-only). */
function WorkoutExercises({ workout }: { workout: Workout }) {
  const { exerciseById, variationById } = useStore();
  return (
    <ol className="flex flex-col gap-8">
      {workout.exercises.map((exercise) => {
        // A deleted exercise or variation keeps its name here (soft delete).
        const variation = exercise.variationId
          ? variationById(exercise.variationId)
          : undefined;
        return (
          <li
            key={exercise.id}
            className="flex flex-col gap-2 border-t border-foreground/15 pt-3"
          >
            <div className="flex flex-col">
              <h2 className="font-bold">
                {exerciseById(exercise.exerciseId)?.name ?? "Exercise"}
              </h2>
              {variation && (
                <p className="text-sm text-muted-foreground">
                  {variation.name}
                </p>
              )}
              {exercise.restSeconds !== null && (
                <p className="text-sm tabular-nums text-muted-foreground">
                  Rest {restLabel(exercise.restSeconds)}
                </p>
              )}
            </div>
            <ol className="flex flex-col">
              {exercise.sets.map((set, index) => (
                <li
                  key={set.id}
                  className="grid grid-cols-[2rem_1fr] py-1 tabular-nums"
                >
                  <span className="text-center text-sm text-muted-foreground">
                    {index + 1}
                  </span>
                  <span>
                    {formatWeight(set.weight)} kg × {set.reps ?? "–"}
                    <span className="sr-only"> reps</span>
                  </span>
                </li>
              ))}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

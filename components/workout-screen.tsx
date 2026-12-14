"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useState } from "react";

import { Dialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { ExerciseEditor } from "@/components/exercise-editor";
import { GlowOrb } from "@/components/glow";
import { PageHeader } from "@/components/page-header";
import { DefaultRestControl } from "@/components/rest-dialog";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import {
  durationLabel,
  exerciseAndSetLabel,
  templatesByRecentUse,
  totalVolume,
  volumeLabel,
} from "@/lib/summary";
import type { ActiveWorkout, Workout } from "@/lib/types";
import {
  cloneName,
  FINISH_NEEDS_A_TICK,
  MAX_NAME_LENGTH,
} from "@/lib/validation";

/**
 * /workout: the workout in progress, the "Workout saved" screen right after
 * finishing, or a start screen (start blank or from a template). The workout
 * lives in the store, so it keeps everything (half-typed numbers too) when
 * the user switches tabs. It never asks before leaving: it keeps running.
 */
export function WorkoutScreen() {
  return (
    <DataGate>
      <WorkoutScreenBody />
    </DataGate>
  );
}

/** The workout just finished, until the user is done with its screen. */
type Finished = { workoutId: string; fromTemplateId: string | null };

function WorkoutScreenBody() {
  const { activeWorkout, workouts } = useStore();
  // Kept while the page is hidden: the template choice is still open. If the
  // save fails, it's cleared (and the workout is back on screen).
  const [finished, setFinished] = useState<Finished | null>(null);
  const finishedWorkout = finished
    ? workouts.find((w) => w.id === finished.workoutId)
    : undefined;
  // A workout running again (this one back after a failed save, or a new
  // one from another device) ends the Saved screen, so it can't come back
  // later for an old workout.
  if (activeWorkout && finished) setFinished(null);

  if (activeWorkout) {
    return (
      <ActiveWorkoutView
        workout={activeWorkout}
        onFinished={(workoutId) => {
          setFinished({ workoutId, fromTemplateId: activeWorkout.templateId });
          window.scrollTo({ top: 0 });
        }}
        onFinishFailed={(workoutId) =>
          // The save failed and the workout is back: no Saved screen for it.
          setFinished((f) => (f?.workoutId === workoutId ? null : f))
        }
      />
    );
  }
  if (finished && finishedWorkout) {
    return (
      <SavedScreen
        // A fresh screen (choice, name, messages) for each finished workout.
        key={finishedWorkout.id}
        workout={finishedWorkout}
        fromTemplateId={finished.fromTemplateId}
        onDone={() => {
          setFinished(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }
  return <StartScreen />;
}

function StartScreen() {
  const store = useStore();
  const [error, setError] = useState<string | null>(null);
  // A failed-start message is short-lived UI.
  useLayoutEffect(() => () => setError(null), []);

  const start = (templateId?: string) => {
    const result = store.startWorkout(templateId);
    setError(result.ok ? null : result.error);
    if (result.ok) window.scrollTo({ top: 0 });
  };

  const templates = templatesByRecentUse(store.templates);

  return (
    <>
      <PageHeader
        title="Ready to train?"
        description="Start a blank workout or pick one of your templates."
      />
      <div className="flex flex-col gap-10">
        <Button size="lg" className="self-start sm:min-w-64" onClick={() => start()}>
          Start blank workout
        </Button>

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-bold">
            <span aria-hidden="true" className="mr-2">
              ✱
            </span>
            From a template
          </h2>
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
                    onClick={() => start(template.id)}
                    aria-label={`Start ${template.name}`}
                  >
                    Start
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function ActiveWorkoutView({
  workout,
  onFinished,
  onFinishFailed,
}: {
  workout: ActiveWorkout;
  onFinished: (workoutId: string) => void;
  onFinishFailed: (workoutId: string) => void;
}) {
  const store = useStore();
  const [discarding, setDiscarding] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  // Questions and messages are short-lived UI: cleared when the page is hidden.
  useLayoutEffect(
    () => () => {
      setDiscarding(false);
      setFinishing(false);
      setFinishError(null);
    },
    [],
  );

  const template = workout.templateId
    ? store.templates.find((t) => t.id === workout.templateId)
    : undefined;
  const sets = workout.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.done).length;
  const leftOut = sets.length - done;

  const askFinish = () => {
    if (done === 0) {
      setFinishError(FINISH_NEEDS_A_TICK);
      return;
    }
    setFinishError(null);
    setFinishing(true);
  };

  const finish = () => {
    setFinishing(false);
    let workoutId = "";
    const result = store.finishWorkout({
      onSaveFailed: () => onFinishFailed(workoutId),
    });
    if (!result.ok) {
      setFinishError(result.error);
      return;
    }
    workoutId = result.value.id;
    onFinished(workoutId);
  };
  const started = new Date(workout.startedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      <PageHeader
        title={template?.name ?? "Workout"}
        description={
          <span className="tabular-nums">
            Started {started} · {done} of {sets.length}{" "}
            {sets.length === 1 ? "set" : "sets"} done
          </span>
        }
      />

      <div className="mb-8">
        <DefaultRestControl
          seconds={workout.defaultRestSeconds}
          onSave={(seconds) => {
            const result = store.setWorkoutDefaultRest(seconds);
            return result.ok ? null : result.error;
          }}
        />
      </div>

      <ExerciseEditor
        exercises={workout.exercises}
        onChange={(exercises) => {
          store.updateWorkout(exercises);
          setFinishError(null);
        }}
        withVariations
        tickable
        showLastTime
        defaultRestSeconds={workout.defaultRestSeconds}
      />

      <div className="mt-10 flex flex-col gap-3 border-t border-foreground/15 pt-6">
        {finishError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {finishError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button className="min-w-40" onClick={askFinish}>
            Finish workout
          </Button>
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() => setDiscarding(true)}
          >
            Discard workout
          </Button>
        </div>
      </div>

      <Dialog
        open={discarding}
        onClose={() => setDiscarding(false)}
        title="Discard this workout?"
      >
        <div className="flex flex-col gap-5">
          <p className="text-muted-foreground">
            Everything logged in it will be lost. It won’t appear in your
            history.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                setDiscarding(false);
                store.discardWorkout();
                window.scrollTo({ top: 0 });
              }}
            >
              Discard
            </Button>
            <Button variant="outline" onClick={() => setDiscarding(false)}>
              Keep training
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={finishing}
        onClose={() => setFinishing(false)}
        title="Finish this workout?"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2 tabular-nums">
            <p>
              {done} ticked {done === 1 ? "set" : "sets"} will be saved to your
              history.
            </p>
            {leftOut > 0 && (
              <p className="text-muted-foreground">
                {leftOut} unticked {leftOut === 1 ? "set" : "sets"} will be
                left out.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={finish} className="min-w-32">
              Finish
            </Button>
            <Button variant="outline" onClick={() => setFinishing(false)}>
              Keep training
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

/**
 * Right after finishing: "Workout saved" with the orb, a short summary and
 * the template choice. Started blank: an optional "Save as template".
 * Started from a template: update it, save as new, or leave templates alone
 * (only "Save as new" if that template has been deleted).
 */
function SavedScreen({
  workout,
  fromTemplateId,
  onDone,
}: {
  workout: Workout;
  fromTemplateId: string | null;
  onDone: () => void;
}) {
  const store = useStore();
  const nameId = useId();
  const template = fromTemplateId
    ? store.templates.find((t) => t.id === fromTemplateId)
    : undefined;
  const templateGone = fromTemplateId !== null && !template;

  /** Blank start or deleted template: the name form shows straight away. */
  const [namingChosen, setNaming] = useState(!fromTemplateId);
  // Also when the template turns out to be deleted: "Save as new" is the
  // only choice left.
  const naming = namingChosen || templateGone;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** What was done with templates, once chosen. */
  const [outcome, setOutcome] = useState<{
    kind: "updated" | "new";
    message: string;
  } | null>(null);
  // An update to a template that turns out to be deleted (e.g. in another
  // tab) fails and takes it off the screen: show the choice again.
  const shownOutcome =
    outcome && !(outcome.kind === "updated" && !template) ? outcome : null;
  // A blocked-save message is short-lived UI.
  useLayoutEffect(() => () => setError(null), []);

  const summary = [
    durationLabel(workout.startedAt, workout.finishedAt),
    exerciseAndSetLabel(workout.exercises),
    volumeLabel(totalVolume(workout.exercises)),
  ].join(" · ");

  // The save failed (the store shows why and rolls it back): offer the
  // choice again instead of claiming it worked.
  const dropOutcome = () => setOutcome(null);

  const startNaming = () => {
    setName(template ? cloneName(template.name, store.templates) : "");
    setError(null);
    setNaming(true);
    requestAnimationFrame(() => document.getElementById(nameId)?.focus());
  };

  const saveAsNew = () => {
    const result = store.saveWorkoutAsTemplate(workout.id, name, {
      onSaveFailed: dropOutcome,
    });
    if (!result.ok) {
      setError(result.error);
      document.getElementById(nameId)?.focus();
      return;
    }
    setError(null);
    setOutcome({
      kind: "new",
      message: `Saved as the template “${result.value.name}”.`,
    });
  };

  const update = () => {
    if (!template) return;
    const result = store.updateTemplateFromWorkout(template.id, workout.id, {
      onSaveFailed: dropOutcome,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setOutcome({
      kind: "updated",
      message: `Updated “${template.name}” with today’s sets.`,
    });
  };

  return (
    <div className="flex flex-col gap-10">
      {/* Big moment: compact orb behind the message, so the template choice
          below stays on screen. */}
      <div className="relative isolate flex min-h-[16rem] flex-col items-center justify-center gap-3 text-center">
        <GlowOrb size="compact" className="opacity-75 blur-[40px]" />
        <h1 className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">
          Workout saved
        </h1>
        <p className="font-medium tabular-nums">{summary}</p>
      </div>

      <section className="flex flex-col gap-4 border-t border-foreground/15 pt-6">
        {shownOutcome ? (
          <>
            <p role="status" className="font-medium">
              {shownOutcome.message}
            </p>
            <Button className="self-start sm:min-w-40" onClick={onDone}>
              Done
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h2 className="font-bold">
                <span aria-hidden="true" className="mr-2">
                  ✱
                </span>
                {template
                  ? `Started from “${template.name}”`
                  : "Save as a template?"}
              </h2>
              <p className="text-muted-foreground">
                {template
                  ? "Keep the template as it is, or save today’s exercises and sets to it."
                  : templateGone
                    ? "The template this workout started from has been deleted. You can save today’s exercises and sets as a new one."
                    : "Start the same exercises and sets in one tap next time. Optional."}
              </p>
            </div>

            {template && !naming && (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button className="h-auto min-h-11 whitespace-normal py-2 text-left" onClick={update}>
                  Update “{template.name}”
                </Button>
                <Button variant="outline" onClick={startNaming}>
                  Save as new template
                </Button>
                <Button variant="outline" onClick={onDone}>
                  Don’t change templates
                </Button>
              </div>
            )}

            {naming && (
              <form
                className="flex flex-col gap-3"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  saveAsNew();
                }}
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor={nameId}>Template name</Label>
                  <Input
                    id={nameId}
                    value={name}
                    maxLength={MAX_NAME_LENGTH + 20}
                    onChange={(event) => {
                      setName(event.target.value);
                      setError(null);
                    }}
                    placeholder="e.g. Upper body A"
                    autoComplete="off"
                    aria-invalid={error ? true : undefined}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" className="min-w-40">
                    Save template
                  </Button>
                  {template ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setNaming(false);
                        setError(null);
                      }}
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button type="button" variant="outline" onClick={onDone}>
                      {templateGone ? "Don’t save" : "Skip"}
                    </Button>
                  )}
                </div>
              </form>
            )}

            {error && !naming && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

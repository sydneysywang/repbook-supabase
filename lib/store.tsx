"use client";

// Client store (DESIGN.md → Architecture): loads the user's rows once, then
// pages read from here and call its actions. Every action validates first
// (lib/validation.ts), updates the screen straight away, saves through
// lib/db.ts, and if the save fails, undoes its own change and shows a message.
//
// Saves for one item (a template, a custom exercise, a variation) run one at a
// time, in order: a delete never overtakes the insert it follows. If a save
// fails, the item goes back to its last saved state, but only once no later
// save for it is waiting, so a failure never undoes a later save that worked.
//
// The active workout is different: it's the user's work in progress, so a
// failed save never rolls it back. The screen keeps it, the save is retried,
// and edits are saved a moment after typing stops (debounced). Finishing it
// saves the workout to history first and only then ends the active one; if
// that save fails, the workout comes back on screen.
//
// Template edits carry the version (`updatedAt`) they were made from: if the
// template changed in another tab or device meanwhile, nothing is
// overwritten. The screen takes the latest version and the edits go back to
// the form, merged onto it (lib/save-queue.ts → mergeEdits), to check and
// save again. Templates, custom exercises and variations are read again when
// the browser tab is shown, except items with unsaved edits or a queued save.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import * as db from "@/lib/db";
import { mergeEdits, redoes, type Covers } from "@/lib/save-queue";
import {
  canTick,
  parseNumber,
  useHasDraft,
  type DraftExercise,
} from "@/lib/drafts";
import { BUILT_IN_EXERCISES, isBuiltInId } from "@/lib/exercise-library";
import {
  clearWorkoutBackup,
  readWorkoutBackup,
  workoutToRestore,
  writeWorkoutBackup,
} from "@/lib/workout-backup";
import type {
  ActiveWorkout,
  Exercise,
  MuscleGroup,
  Template,
  Variation,
  Workout,
  WorkoutExercise,
} from "@/lib/types";
import {
  cleanName,
  cloneName,
  DEFAULT_REST_SECONDS,
  FINISH_NEEDS_A_TICK,
  isValidRest,
  MAX_TEMPLATES,
  nameProblem,
  REST_RULE_MESSAGE,
  TEMPLATE_LIMIT_MESSAGE,
  templateProblem,
  workoutProblem,
  type TemplateInput,
  type TemplateProblem,
} from "@/lib/validation";

/**
 * What an action returns: the new value, or a message saying what to fix
 * (for templates, also which field or set to outline).
 */
export type Result<T = void> =
  | { ok: true; value: T }
  | ({ ok: false; error: string } & Omit<TemplateProblem, "message">);

/** A problem to show: a timed-out session gets its own message and link. */
export type StoreProblem =
  | { kind: "session" }
  | { kind: "failed"; message: string };

type Data = {
  customExercises: Exercise[];
  variations: Variation[];
  templates: Template[];
  /** Saved workouts, newest first. */
  workouts: Workout[];
};

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; problem: StoreProblem };

export type Store = {
  load: LoadState;
  retryLoad: () => void;

  /** Built-ins + custom exercises, soft-deleted ones included (for names). */
  exercises: Exercise[];
  variations: Variation[];
  templates: Template[];
  /** Saved workouts, newest first. */
  workouts: Workout[];
  exerciseById: (id: string) => Exercise | undefined;
  variationById: (id: string) => Variation | undefined;

  /** The last failed save, already rolled back. */
  saveProblem: StoreProblem | null;
  dismissSaveProblem: () => void;

  addCustomExercise: (name: string, muscleGroup: MuscleGroup) => Result<Exercise>;
  renameCustomExercise: (id: string, name: string) => Result;
  deleteCustomExercise: (id: string) => Result;
  addVariation: (exerciseId: string, name: string) => Result<Variation>;
  renameVariation: (id: string, name: string) => Result;
  deleteVariation: (id: string) => Result;

  /**
   * Checks the template rules and the 20 limit, then saves a new template.
   * `onSaveFailed` runs if the save fails and is rolled back (e.g. to give the
   * form its draft back, so nothing typed is lost).
   */
  createTemplate: (
    input: TemplateInput,
    options?: SaveOptions,
  ) => Result<Template>;
  /**
   * Checks the template rules, then saves the changes. If the template
   * changed elsewhere meanwhile, the latest version is shown and
   * `onConflict` gets the edits merged onto it (or `onSaveFailed` runs).
   */
  updateTemplate: (
    id: string,
    input: TemplateInput,
    options?: TemplateSaveOptions,
  ) => Result;
  /** Saves a copy named "<name> (copy)" (numbered if taken). */
  cloneTemplate: (id: string) => Result<Template>;
  deleteTemplate: (id: string) => Result;

  /** The workout in progress, or null. */
  activeWorkout: ActiveWorkout | null;
  /**
   * Starts a workout: blank, or from a template (copies its exercises and
   * sets, nothing ticked). Only one runs at a time.
   */
  startWorkout: (templateId?: string) => Result<ActiveWorkout>;
  /**
   * Replaces the workout's exercises and sets (as typed). A tick stays only
   * on a set with a valid weight and reps. Saved shortly after typing stops.
   * Ticking a set (re)starts the rest countdown with its exercise's rest
   * (override, else the default; 0 = no countdown).
   */
  updateWorkout: (exercises: DraftExercise[]) => void;
  /**
   * Adds time to the rest countdown; once it's over, starts a new one that
   * long.
   */
  extendRest: (seconds: number) => void;
  /** Ends the rest countdown. */
  skipRest: () => void;
  /** Sets the workout's default rest (whole seconds, 0–600; 0 = no timer). */
  setWorkoutDefaultRest: (seconds: number) => Result;
  /** Ends the workout in progress without saving it to history. */
  discardWorkout: () => void;
  /**
   * Saves workout edits not yet sent (typed in the last moment) and waits a
   * little for them, e.g. before signing out.
   */
  saveWorkoutNow: () => Promise<void>;
  /**
   * Saves the workout in progress to history and ends it. Only ticked sets
   * are kept; exercises with none are dropped; at least one is needed.
   * `onSaveFailed` runs if the save fails (the workout is then back on
   * screen, still running).
   */
  finishWorkout: (options?: SaveOptions) => Result<Workout>;
  /**
   * A new template from a saved workout: its exercises, order and sets,
   * never variations. Template rules and the 20 limit apply.
   */
  saveWorkoutAsTemplate: (
    workoutId: string,
    name: string,
    options?: SaveOptions,
  ) => Result<Template>;
  /** Replaces a template's exercises and sets with a saved workout's. */
  updateTemplateFromWorkout: (
    templateId: string,
    workoutId: string,
    options?: SaveOptions,
  ) => Result;

  /**
   * Saves edits to a past workout: its exercises, variations, sets and
   * order (never its date or times). Every set needs a weight and reps.
   */
  updateSavedWorkout: (
    id: string,
    exercises: WorkoutExercise[],
    options?: SaveOptions,
  ) => Result;
  /** Deletes a past workout from history. */
  deleteSavedWorkout: (id: string) => Result;
};

export type SaveOptions = {
  onSaveFailed?: () => void;
  /** Called once the item's last queued save has reached the database. */
  onSaved?: () => void;
};

export type TemplateSaveOptions = SaveOptions & {
  /**
   * The template changed elsewhere, so the save didn't go through: `merged`
   * is the user's edits on top of its `latest` version (to put back in the
   * form). Not called when the edits add nothing to the latest version.
   */
  onConflict?: (merged: Template, latest: Template) => void;
  /**
   * The saved version the edits started from (e.g. when a form's draft was
   * started); defaults to the one on screen.
   */
  from?: Template;
};

type ItemSaveOptions = SaveOptions & {
  /** Instead of the rollback when the item is gone from the database. */
  ifMissing?: (data: Data) => Data;
  /**
   * Instead of the rollback when the item changed elsewhere (a
   * db.ConflictError). `base` is what this edit started from; `resolve` gets
   * the latest version and the oldest failed edit's `base`, gives the edits
   * back, and returns the change that shows the latest version and whether
   * edits went back to a form (which decides the message).
   */
  ifConflict?: {
    base: unknown;
    resolve: (
      latest: unknown,
      base: unknown,
    ) => { update: (data: Data) => Data; keptEdits: boolean };
  };
};

/** A save that failed and that no later save has redone yet. */
type FailedSave = {
  covers: Covers;
  error: unknown;
  /** Puts this save's fields back as they were before it. */
  rollback: (data: Data) => Data;
  options?: ItemSaveOptions;
};

/** The saves still running for one item, oldest first. */
type ItemQueue = {
  /** Resolves when the last queued save has finished. */
  tail: Promise<void>;
  waiting: number;
  /** Failed saves no later success has redone, oldest first. */
  failed: FailedSave[];
};

const StoreContext = createContext<Store | null>(null);

const EMPTY: Data = {
  customExercises: [],
  variations: [],
  templates: [],
  workouts: [],
};

/** What a template edit changes, for merging after a conflict. */
const TEMPLATE_MERGE_FIELDS = ["name", "defaultRestSeconds", "exercises"] as const;

/** The template fields a template edit saves (never `lastUsedAt`). */
const TEMPLATE_EDIT_FIELDS = [...TEMPLATE_MERGE_FIELDS, "updatedAt"] as const;

/** Edits to the active workout are saved this long after the last change. */
const WORKOUT_SAVE_DELAY_MS = 600;
/** After a failed active-workout save, try again this much later. */
const WORKOUT_RETRY_MS = 10_000;
/** Before signing out, wait at most this long for workout edits to save. */
const SAVE_NOW_WAIT_MS = 5_000;

const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export function StoreProvider({
  userId,
  children,
}: {
  /** The signed-in user: unsaved workout edits are backed up per user. */
  userId: string;
  children: React.ReactNode;
}) {
  const [data, setData] = useState<Data>(EMPTY);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveProblem, setSaveProblem] = useState<StoreProblem | null>(null);
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(
    null,
  );
  const queues = useRef(new Map<string, ItemQueue>());
  /** Bumped when a save is queued and when it settles (see `refreshLibrary`). */
  const saveEvents = useRef(0);
  /**
   * Each template's `updatedAt` as last confirmed by the database (not the
   * screen's, which runs ahead of failed saves): template edits only go
   * through while the row still has it.
   */
  const templateVersions = useRef(new Map<string, string>());
  /** True once the first load has put the user's data on screen. */
  const loaded = useRef(false);
  const hasDraft = useHasDraft();
  /** `data.workouts`, for the workout sync (which runs outside renders). */
  const history = useRef<Workout[]>([]);
  /**
   * The history id for each active workout (by its start), so tapping Finish
   * again after a save whose answer was lost replaces that row, never adds a
   * second copy of the workout.
   */
  const finishIds = useRef(new Map<string, string>());
  /**
   * Bumped when an edit or delete of a saved workout starts and when its
   * write settles, so a history read that overlapped one is dropped.
   */
  const historyEdits = useRef(0);
  useEffect(() => {
    history.current = data.workouts;
  }, [data.workouts]);

  /**
   * Reads saved workouts again, e.g. after one was finished elsewhere.
   * `stale` is asked once the read is back: true if this screen changed
   * history meanwhile (a Finish), so the read is older than the screen.
   */
  const reloadHistory = useCallback(async (stale: () => boolean) => {
    const edits = historyEdits.current;
    const workouts = await db.listWorkouts().catch(() => null);
    // A save to a saved workout still running would be undone by older data.
    const busy = [...queues.current.keys()].some((k) =>
      k.startsWith("workout"),
    );
    // An edit or delete here overlapped the read: it may predate the change.
    const edited = historyEdits.current !== edits;
    if (!workouts || busy || edited || stale()) return;
    history.current = workouts;
    setData((d) => ({ ...d, workouts }));
  }, []);

  const workoutSync = useWorkoutSync(
    setActiveWorkout,
    setSaveProblem,
    history,
    reloadHistory,
    userId,
  );

  // Load everything the user owns, once (and again on Retry).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [customExercises, variations, templates, workouts, workout] =
          await Promise.all([
            db.listCustomExercises(),
            db.listVariations(),
            db.listTemplates(),
            db.listWorkouts(),
            db.getActiveWorkout(),
          ]);
        if (cancelled) return;
        setData({ customExercises, variations, templates, workouts });
        templateVersions.current = new Map(
          templates.map((t) => [t.id, t.updatedAt]),
        );
        loaded.current = true;
        // Before the workout: one already in history (a Finish that saved it
        // but couldn't delete the active one) is ended, not shown again.
        history.current = workouts;
        workoutSync.loaded(workout);
        setLoad({ status: "ready" });
      } catch (error) {
        const problem = await describeFailure(error, "load");
        if (!cancelled) setLoad({ status: "error", problem });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt, workoutSync]);

  /**
   * Reads templates, custom exercises and variations again (e.g. changed in
   * another tab or on another device), when the browser tab is shown. Items
   * with a queued save, and templates with unsaved edits in a form, keep
   * this screen's version: the form saves against the version it started
   * from, so a change made elsewhere is caught, not overwritten. A read that
   * overlapped a save is dropped (it may predate the save).
   */
  const refreshLibrary = useCallback(async () => {
    if (!loaded.current) return;
    const before = saveEvents.current;
    let fresh: [Exercise[], Variation[], Template[]];
    try {
      fresh = await Promise.all([
        db.listCustomExercises(),
        db.listVariations(),
        db.listTemplates(),
      ]);
    } catch {
      return; // Not worth a message: the screen still has its data.
    }
    if (saveEvents.current !== before) return;
    const [customExercises, variations, templates] = fresh;
    const queued = (key: string) => queues.current.has(key);
    const keepTemplate = (id: string) =>
      queued(`template:${id}`) || hasDraft(`template:${id}`);
    for (const t of templates) {
      if (!keepTemplate(t.id)) templateVersions.current.set(t.id, t.updatedAt);
    }
    setData((d) => ({
      ...d,
      customExercises: withFresh(d.customExercises, customExercises, (id) =>
        queued(`exercise:${id}`),
      ),
      variations: withFresh(d.variations, variations, (id) =>
        queued(`variation:${id}`),
      ),
      templates: withFresh(d.templates, templates, keepTemplate),
    }));
  }, [hasDraft]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refreshLibrary();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [refreshLibrary]);

  const retryLoad = useCallback(() => {
    setLoad({ status: "loading" });
    setLoadAttempt((n) => n + 1);
  }, []);

  /**
   * Queues a save for one item (`key`, e.g. "template:<id>"). `covers` says
   * what the save writes; `rollback` puts those fields back as they were
   * before this change. A later success clears an earlier failure only if it
   * redoes it (see `redoes`): a partial save, like marking a template used,
   * never hides a failed edit. When the item's last queued save has finished,
   * every failure left is rolled back (newest first), each failed save's
   * `onSaveFailed` runs and the error is shown.
   */
  const save = useCallback(
    (
      key: string,
      covers: Covers,
      write: () => Promise<void>,
      rollback: (data: Data) => Data,
      options?: ItemSaveOptions,
    ) => {
      const queue: ItemQueue = queues.current.get(key) ?? {
        tail: Promise.resolve(),
        waiting: 0,
        failed: [],
      };
      queues.current.set(key, queue);
      queue.waiting += 1;
      saveEvents.current += 1;
      queue.tail = queue.tail.then(async () => {
        try {
          await write();
          // Saved: failures this save wrote over no longer matter.
          queue.failed = queue.failed.filter((f) => !redoes(covers, f.covers));
        } catch (caught) {
          queue.failed.push({
            covers,
            error: caught ?? new Error("Save failed"),
            rollback,
            options,
          });
        }
        queue.waiting -= 1;
        saveEvents.current += 1;
        if (queue.waiting > 0) return; // A later save decides.
        queues.current.delete(key);
        const failed = queue.failed;
        if (failed.length === 0) {
          options?.onSaved?.();
          return;
        }
        // A failed insert makes later saves fail as "missing": the item was
        // never saved, not deleted on another device.
        const insert = failed.find((f) => f.covers === "insert");
        const gone = insert
          ? undefined
          : failed.find(
              (f) =>
                f.error instanceof db.DbError &&
                f.error.kind === "missing" &&
                f.options?.ifMissing,
            );
        let keptEdits = false;
        const conflict = failed.findLast(
          (f) => f.error instanceof db.ConflictError && f.options?.ifConflict,
        );
        if (gone?.options?.ifMissing) {
          // Deleted elsewhere: nothing to save the edits into.
          setData(gone.options.ifMissing);
        } else if (!insert && conflict) {
          // Changed elsewhere: the other failures roll back as usual; the
          // edits go back to the form on top of the latest version, which
          // the screen shows instead of rolling back to an older one.
          const edits = failed.filter((f) => f.options?.ifConflict);
          const others = failed.filter((f) => !f.options?.ifConflict);
          setData((d) => others.reduceRight((acc, f) => f.rollback(acc), d));
          for (const f of others) f.options?.onSaveFailed?.();
          const newest = edits[edits.length - 1].options!.ifConflict!;
          const oldest = edits[0].options!.ifConflict!;
          const resolved = newest.resolve(
            (conflict.error as db.ConflictError<unknown>).latest,
            oldest.base,
          );
          keptEdits = resolved.keptEdits;
          setData(resolved.update);
        } else {
          setData((d) => failed.reduceRight((acc, f) => f.rollback(acc), d));
          // Oldest first, so the newest edits are the ones brought back.
          for (const f of failed) f.options?.onSaveFailed?.();
        }
        // A timed-out session wins (signing in again fixes the rest), then
        // what the screen shows: gone, never saved, or the newest failure.
        const session = failed.find(
          (f) => f.error instanceof db.DbError && f.error.kind === "session",
        );
        const cause =
          session ?? gone ?? insert ?? conflict ?? failed[failed.length - 1];
        setSaveProblem(
          cause === conflict && !keptEdits
            ? {
                kind: "failed",
                message:
                  "This template was changed in another tab, so your change wasn't saved. Its latest version is shown: try again if it's still needed.",
              }
            : await describeFailure(cause.error, "save").catch(() => ({
                kind: "failed" as const,
                message: "Couldn't save your change. Please try again.",
              })),
        );
      });
    },
    [],
  );

  const store = useMemo<Store>(() => {
    const exercises = [...BUILT_IN_EXERCISES, ...data.customExercises];
    const exerciseById = (id: string) => exercises.find((e) => e.id === id);
    const variationById = (id: string) =>
      data.variations.find((v) => v.id === id);
    const liveExercises = exercises.filter((e) => !e.deleted);
    const liveVariationsOf = (exerciseId: string) =>
      data.variations.filter((v) => v.exerciseId === exerciseId && !v.deleted);

    /** Sets one field of a custom exercise. */
    const patchExercise =
      (id: string, patch: Partial<Exercise>) =>
      (d: Data): Data => ({
        ...d,
        customExercises: d.customExercises.map((e) =>
          e.id === id ? { ...e, ...patch } : e,
        ),
      });
    const patchVariation =
      (id: string, patch: Partial<Variation>) =>
      (d: Data): Data => ({
        ...d,
        variations: d.variations.map((v) =>
          v.id === id ? { ...v, ...patch } : v,
        ),
      });

    const exerciseName = (id: string) => exerciseById(id)?.name ?? "Exercise";
    const templateById = (id: string) => data.templates.find((t) => t.id === id);
    const setTemplates =
      (update: (templates: Template[]) => Template[]) =>
      (d: Data): Data => ({ ...d, templates: update(d.templates) });
    const workoutById = (id: string) => data.workouts.find((w) => w.id === id);
    const setWorkouts =
      (update: (workouts: Workout[]) => Workout[]) =>
      (d: Data): Data => ({ ...d, workouts: update(d.workouts) });
    /** Puts a workout back (replacing or re-adding it), newest first. */
    const putWorkout = (workout: Workout) =>
      setWorkouts((ws) =>
        [...ws.filter((w) => w.id !== workout.id), workout].sort(
          (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
        ),
      );

    /** The rules a template must pass, as a failed Result (or null). */
    const templateFailure = (input: TemplateInput, exceptId?: string) => {
      const problem = templateProblem(
        input,
        data.templates,
        exerciseName,
        exceptId,
      );
      if (!problem) return null;
      const { message, ...where } = problem;
      return { ok: false as const, error: message, ...where };
    };

    /** Saves a new template: limit first, then it shows straight away. */
    const insertTemplate = (
      template: Template,
      options?: SaveOptions,
    ): Result<Template> => {
      if (data.templates.length >= MAX_TEMPLATES) {
        return fail(TEMPLATE_LIMIT_MESSAGE);
      }
      setData(setTemplates((ts) => [...ts, template]));
      save(
        `template:${template.id}`,
        "insert",
        async () => {
          await db.insertTemplate(template);
          templateVersions.current.set(template.id, template.updatedAt);
        },
        setTemplates((ts) => ts.filter((t) => t.id !== template.id)),
        options,
      );
      return ok(template);
    };

    const createTemplate = (
      input: TemplateInput,
      options?: SaveOptions,
    ): Result<Template> => {
      const failure = templateFailure(input);
      if (failure) return failure;
      const now = new Date().toISOString();
      return insertTemplate(
        {
          id: crypto.randomUUID(),
          name: cleanName(input.name),
          defaultRestSeconds: input.defaultRestSeconds,
          exercises: toTemplateExercises(input),
          createdAt: now,
          updatedAt: now,
          lastUsedAt: null,
        },
        options,
      );
    };

    const updateTemplate = (
      id: string,
      input: TemplateInput,
      options?: TemplateSaveOptions,
    ): Result => {
      const current = templateById(id);
      if (!current) return fail("That template no longer exists.");
      const failure = templateFailure(input, id);
      if (failure) return failure;
      const name = cleanName(input.name);
      const { defaultRestSeconds } = input;
      const exercises = toTemplateExercises(input);
      const unchanged =
        name === current.name &&
        defaultRestSeconds === current.defaultRestSeconds &&
        JSON.stringify(exercises) === JSON.stringify(current.exercises);
      if (unchanged) return ok(undefined);
      // The saved version the edits started from: a form's draft may predate
      // a change made on this screen since (e.g. updated from a workout).
      const from = options?.from ?? current;
      const updated: Template = {
        ...current,
        name,
        defaultRestSeconds,
        exercises,
        updatedAt: new Date().toISOString(),
      };
      setData(
        setTemplates((ts) => ts.map((t) => (t.id === id ? updated : t))),
      );
      save(
        `template:${id}`,
        TEMPLATE_EDIT_FIELDS,
        async () => {
          await db.updateTemplate(
            id,
            { name, defaultRestSeconds, exercises, updatedAt: updated.updatedAt },
            // The version the edits started from. For the one on screen, the
            // version the database last confirmed (read when the save runs:
            // an earlier queued save may have moved it). A save that worked
            // but whose answer was lost leaves that one behind, so the next
            // edit is reported as a conflict: its edits are still kept.
            from.updatedAt === current.updatedAt
              ? (templateVersions.current.get(id) ?? current.updatedAt)
              : from.updatedAt,
          );
          templateVersions.current.set(id, updated.updatedAt);
        },
        // Back to the saved version of the edited fields (not lastUsedAt,
        // which another save may have changed), even if a later delete
        // (that also failed) took it off the screen.
        setTemplates((ts) =>
          ts.some((t) => t.id === id)
            ? ts.map((t) =>
                t.id === id
                  ? {
                      ...t,
                      name: current.name,
                      defaultRestSeconds: current.defaultRestSeconds,
                      exercises: current.exercises,
                      updatedAt: current.updatedAt,
                    }
                  : t,
              )
            : [...ts, current],
        ),
        {
          ...options,
          // Deleted on another device: take it off this screen too.
          ifMissing: setTemplates((ts) => ts.filter((t) => t.id !== id)),
          // Changed in another tab or on another device: show its latest
          // version and give the edits back, merged onto it.
          ifConflict: {
            base: from,
            resolve: (latest, base) => {
              const theirs = latest as Template;
              templateVersions.current.set(id, theirs.updatedAt);
              const update = setTemplates((ts) =>
                ts.some((t) => t.id === id)
                  ? ts.map((t) => (t.id === id ? theirs : t))
                  : [...ts, theirs],
              );
              // No form to give the edits back to (e.g. updated from a
              // finished workout): offer the choice again.
              if (!options?.onConflict) {
                options?.onSaveFailed?.();
                return { update, keptEdits: false };
              }
              const merged = mergeEdits(
                base as Template,
                updated,
                theirs,
                TEMPLATE_MERGE_FIELDS,
              );
              const addsNothing = TEMPLATE_MERGE_FIELDS.every(
                (f) => JSON.stringify(merged[f]) === JSON.stringify(theirs[f]),
              );
              if (!addsNothing) options.onConflict(merged, theirs);
              return { update, keptEdits: !addsNothing };
            },
          },
        },
      );
      return ok(undefined);
    };

    return {
      load,
      retryLoad,
      exercises,
      variations: data.variations,
      templates: data.templates,
      workouts: data.workouts,
      exerciseById,
      variationById,
      saveProblem,
      dismissSaveProblem: () => setSaveProblem(null),

      addCustomExercise(name, muscleGroup) {
        const problem = nameProblem(name, liveExercises, "exercise");
        if (problem) return fail(problem);
        const exercise: Exercise = {
          id: crypto.randomUUID(),
          name: cleanName(name),
          muscleGroup,
          builtIn: false,
          deleted: false,
        };
        setData((d) => ({
          ...d,
          customExercises: [...d.customExercises, exercise],
        }));
        save(
          `exercise:${exercise.id}`,
          "insert",
          () => db.insertCustomExercise(exercise),
          (d) => ({
            ...d,
            customExercises: d.customExercises.filter(
              (e) => e.id !== exercise.id,
            ),
          }),
        );
        return ok(exercise);
      },

      renameCustomExercise(id, name) {
        const current = data.customExercises.find((e) => e.id === id);
        if (!current || isBuiltInId(id)) {
          return fail("Built-in exercises can't be renamed.");
        }
        // Unchanged first: a name saved before a stricter rule stays valid.
        const cleaned = cleanName(name);
        if (cleaned === current.name) return ok(undefined);
        const problem = nameProblem(name, liveExercises, "exercise", id);
        if (problem) return fail(problem);
        setData(patchExercise(id, { name: cleaned }));
        save(
          `exercise:${id}`,
          ["name"],
          () => db.updateCustomExercise(id, { name: cleaned }),
          patchExercise(id, { name: current.name }),
        );
        return ok(undefined);
      },

      deleteCustomExercise(id) {
        const current = data.customExercises.find((e) => e.id === id);
        if (!current || isBuiltInId(id)) {
          return fail("Built-in exercises can't be deleted.");
        }
        setData(patchExercise(id, { deleted: true }));
        save(
          `exercise:${id}`,
          ["deleted"],
          () => db.updateCustomExercise(id, { deleted: true }),
          patchExercise(id, { deleted: false }),
        );
        return ok(undefined);
      },

      addVariation(exerciseId, name) {
        const problem = nameProblem(
          name,
          liveVariationsOf(exerciseId),
          "variation",
        );
        if (problem) return fail(problem);
        const variation: Variation = {
          id: crypto.randomUUID(),
          exerciseId,
          name: cleanName(name),
          deleted: false,
        };
        setData((d) => ({ ...d, variations: [...d.variations, variation] }));
        save(
          `variation:${variation.id}`,
          "insert",
          () => db.insertVariation(variation),
          (d) => ({
            ...d,
            variations: d.variations.filter((v) => v.id !== variation.id),
          }),
        );
        return ok(variation);
      },

      renameVariation(id, name) {
        const current = variationById(id);
        if (!current) return fail("That variation no longer exists.");
        // Unchanged first: a name saved before a stricter rule stays valid.
        const cleaned = cleanName(name);
        if (cleaned === current.name) return ok(undefined);
        const problem = nameProblem(
          name,
          liveVariationsOf(current.exerciseId),
          "variation",
          id,
        );
        if (problem) return fail(problem);
        setData(patchVariation(id, { name: cleaned }));
        save(
          `variation:${id}`,
          ["name"],
          () => db.updateVariation(id, { name: cleaned }),
          patchVariation(id, { name: current.name }),
        );
        return ok(undefined);
      },

      deleteVariation(id) {
        if (!variationById(id)) return fail("That variation no longer exists.");
        setData(patchVariation(id, { deleted: true }));
        save(
          `variation:${id}`,
          ["deleted"],
          () => db.updateVariation(id, { deleted: true }),
          patchVariation(id, { deleted: false }),
        );
        return ok(undefined);
      },

      createTemplate,
      updateTemplate,

      cloneTemplate(id) {
        const current = templateById(id);
        if (!current) return fail("That template no longer exists.");
        const now = new Date().toISOString();
        return insertTemplate({
          id: crypto.randomUUID(),
          name: cloneName(current.name, data.templates),
          defaultRestSeconds: current.defaultRestSeconds,
          // Fresh ids, so the copy shares nothing with the original.
          exercises: current.exercises.map((exercise) => ({
            ...exercise,
            id: crypto.randomUUID(),
            sets: exercise.sets.map((set) => ({
              ...set,
              id: crypto.randomUUID(),
            })),
          })),
          createdAt: now,
          updatedAt: now,
          lastUsedAt: null,
        });
      },

      deleteTemplate(id) {
        const current = templateById(id);
        if (!current) return fail("That template no longer exists.");
        setData(setTemplates((ts) => ts.filter((t) => t.id !== id)));
        save(
          `template:${id}`,
          "all",
          () => db.deleteTemplate(id),
          setTemplates((ts) =>
            ts.some((t) => t.id === id) ? ts : [...ts, current],
          ),
        );
        return ok(undefined);
      },

      activeWorkout,

      startWorkout(templateId) {
        if (activeWorkout) {
          return fail("A workout is already running. Finish or discard it first.");
        }
        // If that save fails, the finished workout comes back on screen:
        // a new one started meanwhile would leave it nowhere.
        if (workoutSync.ending()) {
          return fail(
            "Your last workout is still saving. Try again in a moment.",
          );
        }
        let exercises: ActiveWorkout["exercises"] = [];
        let defaultRestSeconds = DEFAULT_REST_SECONDS;
        const startedAt = new Date().toISOString();
        if (templateId) {
          const template = templateById(templateId);
          if (!template) return fail("That template no longer exists.");
          // Marks it as used (Home lists recently used templates first).
          const markUsed = (lastUsedAt: string | null) =>
            setTemplates((ts) =>
              ts.map((t) => (t.id === templateId ? { ...t, lastUsedAt } : t)),
            );
          setData(markUsed(startedAt));
          save(
            `template:${templateId}`,
            ["lastUsedAt"],
            () => db.updateTemplate(templateId, { lastUsedAt: startedAt }),
            markUsed(template.lastUsedAt),
            {
              ifMissing: setTemplates((ts) =>
                ts.filter((t) => t.id !== templateId),
              ),
            },
          );
          // Fresh ids: the workout shares nothing with the template. Rest
          // settings come along.
          defaultRestSeconds = template.defaultRestSeconds;
          exercises = template.exercises.map((exercise) => ({
            id: crypto.randomUUID(),
            exerciseId: exercise.exerciseId,
            variationId: null,
            restSeconds: exercise.restSeconds,
            sets: exercise.sets.map((set) => ({
              id: crypto.randomUUID(),
              weight: set.weight === null ? "" : String(set.weight),
              reps: set.reps === null ? "" : String(set.reps),
              done: false,
            })),
          }));
        }
        const workout = normalizeWorkout({
          startedAt,
          templateId: templateId ?? null,
          defaultRestSeconds,
          exercises,
          rest: null,
        });
        workoutSync.change(workout, 0);
        return ok(workout);
      },

      updateWorkout(exercises) {
        const current = workoutSync.current();
        if (!current) return;
        const next = normalizeWorkout({
          ...current,
          exercises: exercises.map((exercise) => ({
            ...exercise,
            sets: exercise.sets.map((set) => ({
              ...set,
              done: set.done ?? false,
            })),
          })),
        });
        // A set ticked just now (re)starts the rest countdown.
        const tickedBefore = new Set(
          current.exercises.flatMap((e) =>
            e.sets.filter((set) => set.done).map((set) => set.id),
          ),
        );
        const ticked = next.exercises.findLast((e) =>
          e.sets.some((set) => set.done && !tickedBefore.has(set.id)),
        );
        if (ticked) {
          const seconds = ticked.restSeconds ?? next.defaultRestSeconds;
          next.rest =
            seconds > 0
              ? {
                  endsAt: new Date(Date.now() + seconds * 1000).toISOString(),
                  seconds,
                }
              : null;
        }
        workoutSync.change(next, WORKOUT_SAVE_DELAY_MS);
      },

      extendRest(seconds) {
        const current = workoutSync.current();
        if (!current?.rest) return;
        const now = Date.now();
        const endsAt = Date.parse(current.rest.endsAt);
        const rest =
          endsAt > now
            ? {
                endsAt: new Date(endsAt + seconds * 1000).toISOString(),
                seconds: current.rest.seconds + seconds,
              }
            : { endsAt: new Date(now + seconds * 1000).toISOString(), seconds };
        workoutSync.change(
          normalizeWorkout({ ...current, rest }),
          WORKOUT_SAVE_DELAY_MS,
        );
      },

      skipRest() {
        const current = workoutSync.current();
        if (!current?.rest) return;
        workoutSync.change(
          normalizeWorkout({ ...current, rest: null }),
          WORKOUT_SAVE_DELAY_MS,
        );
      },

      setWorkoutDefaultRest(seconds) {
        const current = workoutSync.current();
        if (!current) return fail("No workout is running.");
        if (!isValidRest(seconds)) return fail(REST_RULE_MESSAGE);
        if (seconds === current.defaultRestSeconds) return ok(undefined);
        workoutSync.change(
          normalizeWorkout({ ...current, defaultRestSeconds: seconds }),
          WORKOUT_SAVE_DELAY_MS,
        );
        return ok(undefined);
      },

      discardWorkout() {
        workoutSync.change(null, 0);
      },

      saveWorkoutNow: () => workoutSync.saveNow(SAVE_NOW_WAIT_MS),

      finishWorkout(options) {
        if (!activeWorkout) return fail("No workout is running.");
        // Only ticked sets are saved (a tick needs a valid weight and reps).
        const exercises: WorkoutExercise[] = activeWorkout.exercises
          .map((exercise) => ({
            id: exercise.id,
            exerciseId: exercise.exerciseId,
            variationId: exercise.variationId,
            restSeconds: exercise.restSeconds,
            sets: exercise.sets
              .filter((set) => set.done && canTick(set))
              .map((set) => ({
                id: set.id,
                weight: parseNumber(set.weight),
                reps: parseNumber(set.reps),
              })),
          }))
          .filter((exercise) => exercise.sets.length > 0);
        if (exercises.length === 0) return fail(FINISH_NEEDS_A_TICK);
        const now = new Date();
        const started = new Date(activeWorkout.startedAt);
        const workoutId =
          finishIds.current.get(activeWorkout.startedAt) ?? crypto.randomUUID();
        finishIds.current.set(activeWorkout.startedAt, workoutId);
        const workout: Workout = {
          id: workoutId,
          startedAt: activeWorkout.startedAt,
          // Never before the start (clocks differ between devices).
          finishedAt: new Date(
            Math.max(now.getTime(), started.getTime() || 0),
          ).toISOString(),
          // A template deleted meanwhile isn't linked.
          templateId:
            activeWorkout.templateId && templateById(activeWorkout.templateId)
              ? activeWorkout.templateId
              : null,
          defaultRestSeconds: activeWorkout.defaultRestSeconds,
          exercises,
        };
        // Right away, not on the next render: the workout sync checks history
        // to tell a just-finished workout from one still running.
        history.current = [
          workout,
          ...history.current.filter((w) => w.id !== workout.id),
        ];
        setData((d) => ({
          ...d,
          workouts: [workout, ...d.workouts.filter((w) => w.id !== workout.id)],
        }));
        workoutSync.end(
          async () => {
            const { templateGone } = await db.insertWorkout(workout);
            if (!templateGone) return;
            // Deleted elsewhere: take it off this screen, so the "Workout
            // saved" screen offers only "Save as new template".
            setData((d) => ({
              ...d,
              templates: d.templates.filter(
                (t) => t.id !== workout.templateId,
              ),
              workouts: d.workouts.map((w) =>
                w.id === workout.id ? { ...w, templateId: null } : w,
              ),
            }));
          },
          async (error) => {
            // Synchronously, before the queued save of the restored workout
            // runs: it must not count as already in history (and be ended).
            history.current = history.current.filter(
              (w) => w.id !== workout.id,
            );
            setData((d) => ({
              ...d,
              workouts: d.workouts.filter((w) => w.id !== workout.id),
            }));
            options?.onSaveFailed?.();
            setSaveProblem(await describeFinishFailure(error));
          },
        );
        return ok(workout);
      },

      saveWorkoutAsTemplate(workoutId, name, options) {
        const workout = data.workouts.find((w) => w.id === workoutId);
        if (!workout) return fail("That workout no longer exists.");
        return createTemplate(
          {
            name,
            defaultRestSeconds: workout.defaultRestSeconds,
            exercises: templateExercisesFrom(workout),
          },
          options,
        );
      },

      updateTemplateFromWorkout(templateId, workoutId, options) {
        const workout = data.workouts.find((w) => w.id === workoutId);
        if (!workout) return fail("That workout no longer exists.");
        const template = templateById(templateId);
        if (!template) {
          return fail(
            "That template has been deleted. Save it as a new template instead.",
          );
        }
        return updateTemplate(
          templateId,
          {
            name: template.name,
            defaultRestSeconds: workout.defaultRestSeconds,
            exercises: templateExercisesFrom(workout),
          },
          options,
        );
      },

      updateSavedWorkout(id, exercises, options) {
        const current = workoutById(id);
        if (!current) return fail("That workout no longer exists.");
        const problem = workoutProblem(exercises, exerciseName);
        if (problem) {
          const { message, ...where } = problem;
          return { ok: false, error: message, ...where };
        }
        const cleaned: WorkoutExercise[] = exercises.map((exercise) => ({
          id: exercise.id,
          exerciseId: exercise.exerciseId,
          variationId: exercise.variationId,
          restSeconds: exercise.restSeconds,
          sets: exercise.sets.map((set) => ({
            id: set.id,
            weight: set.weight,
            reps: set.reps,
          })),
        }));
        if (JSON.stringify(cleaned) === JSON.stringify(current.exercises)) {
          options?.onSaved?.();
          return ok(undefined);
        }
        const updated: Workout = { ...current, exercises: cleaned };
        setData(putWorkout(updated));
        historyEdits.current += 1;
        save(
          `workout:${id}`,
          // Only the exercises can change once a workout is saved.
          "all",
          () =>
            db.updateWorkoutExercises(id, cleaned).finally(() => {
              historyEdits.current += 1;
            }),
          putWorkout(current),
          {
            ...options,
            // Deleted on another device: take it off this screen too.
            ifMissing: setWorkouts((ws) => ws.filter((w) => w.id !== id)),
          },
        );
        return ok(undefined);
      },

      deleteSavedWorkout(id) {
        const current = workoutById(id);
        if (!current) return fail("That workout no longer exists.");
        setData(setWorkouts((ws) => ws.filter((w) => w.id !== id)));
        historyEdits.current += 1;
        save(
          `workout:${id}`,
          "all",
          () =>
            db.deleteWorkout(id).finally(() => {
              historyEdits.current += 1;
            }),
          putWorkout(current),
        );
        return ok(undefined);
      },
    };
  }, [data, load, retryLoad, saveProblem, save, activeWorkout, workoutSync]);

  return (
    <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
  );
}

/**
 * Saves pending workout edits now; does nothing outside the signed-in app
 * (no store there).
 */
export function useSaveWorkoutNow(): () => Promise<void> {
  const store = useContext(StoreContext);
  return store?.saveWorkoutNow ?? noWorkoutToSave;
}

const noWorkoutToSave = async () => {};

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside <StoreProvider>");
  return store;
}

/** A plain-words description of a failed load or save. */
async function describeFailure(
  error: unknown,
  action: "load" | "save",
): Promise<StoreProblem> {
  const kind = error instanceof db.DbError ? error.kind : "other";
  // Signed out in another tab, or the session ran out. A refused request can
  // also mean that, so check before showing a generic message.
  if (kind === "session" || (kind !== "network" && (await db.isSignedOut()))) {
    return { kind: "session" };
  }
  const what =
    action === "load" ? "Couldn't load your data." : "Couldn't save your change.";
  switch (kind) {
    case "network":
      return {
        kind: "failed",
        message: `${what} Can't reach the server: check your connection and try again.`,
      };
    case "duplicate":
      return {
        kind: "failed",
        message: `${what} That name is already taken.`,
      };
    case "missing":
      return {
        kind: "failed",
        message: `${what} It has been deleted, maybe on another device.`,
      };
    case "conflict":
      return {
        kind: "failed",
        message:
          "This template was changed in another tab. Your edits are kept: check them and save again.",
      };
    case "rule":
      // The database's 20-template trigger (e.g. one added on another device).
      if (error instanceof Error && /template limit/i.test(error.message)) {
        return { kind: "failed", message: `${what} ${TEMPLATE_LIMIT_MESSAGE}` };
      }
      return { kind: "failed", message: `${what} Please try again.` };
    default:
      return { kind: "failed", message: `${what} Please try again.` };
  }
}

/**
 * A list read again from the database, except items `keep` says to leave as
 * this screen has them (a queued save, unsaved edits): those stay, even if
 * the read doesn't have them yet (an insert still saving) or anymore.
 * Otherwise in the read's order.
 */
function withFresh<T extends { id: string }>(
  local: T[],
  fresh: T[],
  keep: (id: string) => boolean,
): T[] {
  const localById = new Map(local.map((item) => [item.id, item]));
  const freshIds = new Set(fresh.map((item) => item.id));
  return [
    ...fresh.flatMap((item) => {
      if (!keep(item.id)) return [item];
      const mine = localById.get(item.id);
      return mine ? [mine] : [];
    }),
    ...local.filter((item) => keep(item.id) && !freshIds.has(item.id)),
  ];
}

/**
 * A saved workout's exercises, order, sets and rest overrides as template
 * input: fresh ids (the template shares nothing with the workout), never
 * variations.
 */
function templateExercisesFrom(workout: Workout): TemplateInput["exercises"] {
  return workout.exercises.map((exercise) => ({
    id: crypto.randomUUID(),
    exerciseId: exercise.exerciseId,
    restSeconds: exercise.restSeconds,
    sets: exercise.sets.map((set) => ({
      id: crypto.randomUUID(),
      weight: set.weight,
      reps: set.reps,
    })),
  }));
}

/** A checked TemplateInput as stored exercises (no variations). */
function toTemplateExercises(input: TemplateInput): WorkoutExercise[] {
  return input.exercises.map((exercise) => ({
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    variationId: null,
    restSeconds: exercise.restSeconds,
    sets: exercise.sets.map((set) => ({
      id: set.id,
      weight: set.weight,
      reps: set.reps,
    })),
  }));
}

/**
 * The active workout in one canonical shape (fixed key order, so two copies
 * compare equal as JSON), with the tick rule applied: a set is ticked only
 * while it has a valid weight and reps.
 */
function normalizeWorkout(workout: ActiveWorkout): ActiveWorkout {
  return {
    startedAt: workout.startedAt,
    templateId: workout.templateId,
    defaultRestSeconds: workout.defaultRestSeconds,
    exercises: workout.exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      variationId: exercise.variationId,
      restSeconds: exercise.restSeconds,
      sets: exercise.sets.map((set) => ({
        id: set.id,
        weight: set.weight,
        reps: set.reps,
        done: set.done && canTick(set),
      })),
    })),
    rest: workout.rest && {
      endsAt: workout.rest.endsAt,
      seconds: workout.rest.seconds,
    },
  };
}

const workoutKey = (workout: ActiveWorkout | null) => JSON.stringify(workout);

const sameStart = (a: string, b: string) =>
  new Date(a).getTime() === new Date(b).getTime();

/**
 * Keeps `active_workouts` in step with the workout on screen. Saves run one
 * at a time and always send the latest state, so a Discard never gets
 * overtaken by an older edit. A failed save keeps the screen as it is (the
 * workout is the user's work) and is retried. Pending edits are sent when
 * the browser tab is hidden; a reload with edits not yet saved gets the
 * browser's own prompt. When the tab is shown again with nothing unsaved,
 * history and the workout are read again, so changes from another device
 * show up.
 *
 * Writes carry the row's version (`updated_at`) and only go through while
 * the row still has it. If it changed elsewhere, this screen takes the
 * database's state and says so: the same workout edited on another device
 * (so neither device's sets are overwritten by the other's older copy), or
 * one finished, discarded or replaced elsewhere. Only a Finish from this
 * screen, or a change that matches what this screen last saved, still goes
 * through.
 */
function useWorkoutSync(
  setWorkout: (workout: ActiveWorkout | null) => void,
  setSaveProblem: React.Dispatch<React.SetStateAction<StoreProblem | null>>,
  /** Saved workouts as this screen has them. */
  history: React.RefObject<Workout[]>,
  /** Reads saved workouts again (keeps `history` up to date). */
  reloadHistory: (stale: () => boolean) => Promise<void>,
  /** Whose browser backup of unsaved edits to keep. */
  userId: string,
) {
  const latest = useRef<ActiveWorkout | null>(null);
  /** What the database holds, as `workoutKey`. */
  const saved = useRef(workoutKey(null));
  /** The row's version as this screen last saw it; null = no row. */
  const version = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  /** The message shown for a run of failed saves (one per run), or null. */
  const failing = useRef<StoreProblem | null>(null);
  /** Finishes whose save to history hasn't settled yet. */
  const ending = useRef(0);
  /** Finishes so far: a history read from before one is out of date. */
  const finishes = useRef(0);
  /** False until the first load, and again after unmount. */
  const live = useRef(false);
  /**
   * The start of a new workout whose first save failed without an answer:
   * its row may exist even though `version` is null, so a Discard checks.
   */
  const maybeSaved = useRef<string | null>(null);

  const api = useMemo(() => {
    const unsaved = () => workoutKey(latest.current) !== saved.current;

    /** Saved to history already (a Finish that couldn't delete the row). */
    const inHistory = (workout: ActiveWorkout) =>
      history.current.some((w) => sameStart(w.startedAt, workout.startedAt));

    /** History read again, unless a Finish happens while it's read. */
    const readHistory = () => {
      const before = finishes.current;
      return reloadHistory(
        () => ending.current > 0 || finishes.current !== before,
      );
    };

    /**
     * Keeps a copy of edits not yet saved in this browser, or removes it once
     * there are none (saved, finished or discarded). Restored on the next
     * load, e.g. after signing in again when the session ran out.
     */
    const syncBackup = () => {
      if (!live.current) return;
      if (latest.current && unsaved()) {
        writeWorkoutBackup(userId, {
          version: version.current,
          workout: latest.current,
        });
      } else {
        clearWorkoutBackup(userId);
      }
    };

    const clearFailing = () => {
      const shown = failing.current;
      failing.current = null;
      if (shown) setSaveProblem((p) => (p === shown ? null : p));
    };

    /**
     * Takes the database's state as this screen's. A workout that's already
     * in history is ended instead (its leftover row is deleted), so it can't
     * be finished twice. Returns what's now on screen.
     */
    const adopt = (stored: db.StoredActiveWorkout | null) => {
      const normal = stored?.workout ? normalizeWorkout(stored.workout) : null;
      version.current = stored?.version ?? null;
      maybeSaved.current = null;
      saved.current = workoutKey(normal);
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (normal && inHistory(normal)) {
        latest.current = null;
        setWorkout(null);
        syncBackup();
        flush();
        return null;
      }
      latest.current = normal;
      setWorkout(normal);
      syncBackup();
      return normal;
    };

    /** A write found the row changed or gone since `version`. */
    const resolveConflict = async (target: ActiveWorkout | null) => {
      // The workout this screen was saving (or ending).
      const mine =
        target ?? (JSON.parse(saved.current) as ActiveWorkout | null);
      const remote = await db.getActiveWorkout();
      if (!live.current) return;
      const theirs = remote?.workout ?? null;
      const theirKey = theirs ? workoutKey(normalizeWorkout(theirs)) : null;
      const same = !!theirs && !!mine && sameStart(theirs.startedAt, mine.startedAt);
      // Finished here (so already in history): it still ends. A stale edit
      // to one finished elsewhere doesn't bring it back.
      const finishedHere = target === null && same && inHistory(theirs!);
      // The row holds what this screen last saved (only its version moved),
      // or this screen never saw the row (its own first save, whose answer
      // was lost): nothing from another device to keep.
      const nothingNewThere =
        theirKey === saved.current || version.current === null;
      if (
        same &&
        (finishedHere || (nothingNewThere && (target === null || !inHistory(theirs!))))
      ) {
        // This screen's version (or its Finish or Discard) goes through.
        version.current = remote!.version;
        saved.current = theirKey!;
        maybeSaved.current = null;
        flush();
        return;
      }
      if (!theirs && (target === null || version.current === null)) {
        // Already gone (as this screen wants), or gone (or unreadable)
        // before a new workout's first save: carry on, over that row.
        version.current = remote?.version ?? null;
        saved.current = workoutKey(null);
        if (target) flush();
        return;
      }
      // Finished, discarded or replaced elsewhere: this screen was stale.
      clearFailing();
      await readHistory();
      if (!live.current) return;
      const now = adopt(remote);
      setSaveProblem({
        kind: "failed",
        message: !now
          ? "This workout was finished or discarded on another device."
          : same
            ? target
              ? "This workout was changed on another device, so that version is shown here. Your last change on this screen wasn't saved: please check it."
              : "This workout was changed on another device, so it wasn't discarded. Its latest version is shown here."
            : "Another workout is running on another device: it's shown here instead.",
      });
    };

    /**
     * Ends a workout this screen has no version for. Nothing to do, unless
     * its first save failed without an answer: then the row may exist, so
     * it's read and, if it's that workout, deleted.
     */
    const deleteUnconfirmed = async (): Promise<db.ActiveWorkoutWrite> => {
      const startedAt = maybeSaved.current;
      if (startedAt === null) return { ok: true, version: null };
      const remote = await db.getActiveWorkout();
      if (!remote?.workout || !sameStart(remote.workout.startedAt, startedAt)) {
        return { ok: true, version: null };
      }
      return db.deleteActiveWorkout(remote.version);
    };

    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      chain.current = chain.current.then(async () => {
        const target = latest.current;
        const key = workoutKey(target);
        if (key === saved.current || !live.current) return;
        try {
          const result = target
            ? await db.saveActiveWorkout(target, version.current)
            : version.current !== null
              ? await db.deleteActiveWorkout(version.current)
              : await deleteUnconfirmed();
          if (!live.current) return;
          if (!result.ok) {
            await resolveConflict(target);
            return;
          }
          version.current = result.version;
          saved.current = key;
          maybeSaved.current = null;
          // Saved again: take down this run's message, if still showing.
          clearFailing();
          syncBackup();
        } catch (error) {
          if (!live.current) return;
          // A first save may have gone through even though no answer came.
          if (target && version.current === null) {
            maybeSaved.current = target.startedAt;
          }
          syncBackup();
          const problem = await describeWorkoutFailure(error);
          // One message per run of failures; a timed-out session is shown
          // again after a dismissal, as edits made since won't save either.
          if (!failing.current) {
            setSaveProblem(problem);
            failing.current = problem;
          } else if (problem.kind === "session") {
            // Becomes the run's message (it may have started as another
            // kind), replacing that one or an empty banner, nothing else.
            const shown = failing.current;
            failing.current = problem;
            setSaveProblem((p) => (p === null || p === shown ? problem : p));
          }
          // Try again later, unless a newer change already queued a save.
          if (problem.kind !== "session" && !timer.current) {
            timer.current = setTimeout(flush, WORKOUT_RETRY_MS);
          }
        }
      });
    };

    return {
      unsaved,
      flush,
      /**
       * Sends any edits not yet saved and waits for the saves queued so far
       * (at most `waitMs`), e.g. before signing out.
       */
      async saveNow(waitMs: number) {
        if (!live.current) return;
        if (unsaved() || timer.current) flush();
        await Promise.race([
          chain.current,
          new Promise((resolve) => setTimeout(resolve, waitMs)),
        ]);
      },
      /** True while a Finish is saving the workout to history. */
      ending: () => ending.current > 0,
      /** The workout as loaded from the database (history loaded first). */
      loaded(stored: db.StoredActiveWorkout | null) {
        live.current = true;
        // Read before adopting, which clears it: edits that never reached
        // the database (session ran out, then a sign-in or reload).
        const backup = readWorkoutBackup(userId, db.parseActiveWorkout);
        adopt(stored);
        const restore = workoutToRestore(backup, stored);
        if (restore && !inHistory(restore)) {
          api.change(normalizeWorkout(restore), 0);
        }
      },
      /**
       * The newest workout, including changes made since the last render (two
       * quick edits in a row must build on each other, not on one snapshot).
       */
      current: () => latest.current,
      /** A change on screen: shown now, saved after `delay` ms. */
      change(workout: ActiveWorkout | null, delay: number) {
        latest.current = workout;
        setWorkout(workout);
        syncBackup();
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        if (delay === 0) flush();
        else timer.current = setTimeout(flush, delay);
      },
      /**
       * Ends the workout: off the screen now; `write` (saving it to history)
       * runs next in line, and only once it has worked is the active one
       * deleted. If it fails, the workout comes back and `onFailed` runs.
       * No new workout can start until the write has settled (`ending`), so
       * there's always room to put it back.
       */
      end(write: () => Promise<void>, onFailed: (error: unknown) => void) {
        const previous = latest.current;
        latest.current = null;
        setWorkout(null);
        syncBackup();
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        ending.current += 1;
        finishes.current += 1;
        chain.current = chain.current.then(async () => {
          try {
            await write();
          } catch (error) {
            if (!live.current) return;
            latest.current = previous;
            setWorkout(previous);
            syncBackup();
            onFailed(error);
          } finally {
            ending.current -= 1;
          }
        });
        // Queued after the write: deletes the active workout if it worked,
        // or saves any edits not yet sent if the workout came back.
        flush();
      },
      /**
       * Reads history and the workout again (e.g. finished on another
       * device). Skipped while this screen has unsaved edits or a Finish is
       * saving: this screen's version wins, and its next save checks.
       */
      async refresh() {
        if (!live.current || unsaved() || timer.current || ending.current) {
          return;
        }
        const before = workoutKey(latest.current);
        let fresh: db.StoredActiveWorkout | null;
        try {
          [fresh] = await Promise.all([db.getActiveWorkout(), readHistory()]);
        } catch {
          return; // Not worth a message: the screen still has the workout.
        }
        // Changed here while reading: this screen's version wins.
        if (workoutKey(latest.current) !== before || unsaved()) return;
        if (ending.current || !live.current) return;
        adopt(fresh);
      },
    };
  }, [setWorkout, setSaveProblem, history, reloadHistory, userId]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (api.unsaved()) api.flush();
      } else {
        void api.refresh();
      }
    };
    const onPageHide = () => {
      if (api.unsaved()) api.flush();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!api.unsaved()) return;
      api.flush();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      live.current = false;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [api]);

  return api;
}

/** A failed Finish: the workout is back on screen, still running. */
async function describeFinishFailure(error: unknown): Promise<StoreProblem> {
  const problem = await describeFailure(error, "save").catch(
    (): StoreProblem => ({ kind: "failed", message: "" }),
  );
  if (problem.kind === "session") return problem;
  const network = error instanceof db.DbError && error.kind === "network";
  return {
    kind: "failed",
    message: network
      ? "Couldn't save your workout: can't reach the server. It's still running: check your connection and tap Finish again."
      : "Couldn't save your workout. It's still running: tap Finish again.",
  };
}

/** A failed active-workout save: the workout stays on screen. */
async function describeWorkoutFailure(error: unknown): Promise<StoreProblem> {
  const problem = await describeFailure(error, "save").catch(
    (): StoreProblem => ({ kind: "failed", message: "" }),
  );
  if (problem.kind === "session") return problem;
  const network = error instanceof db.DbError && error.kind === "network";
  return {
    kind: "failed",
    message: network
      ? "Couldn't save your workout: can't reach the server. It's kept on this screen, and saving will try again."
      : "Couldn't save your workout. It's kept on this screen, and saving will try again.",
  };
}

"use client";

// Unsaved edits (AGENTS.md → "Hidden pages keep their state"). Edit forms keep
// their draft here, in the signed-in layout, rather than only in page state:
// in-app links ask "Discard your changes?" first (components/leave-guard.tsx),
// but browser back/forward can't be asked about, and Next.js may drop a
// hidden page (more than 3 pages). A reload gets the browser's own prompt
// and still loses it. Keyed by user in the signed-in layout, so another
// account never sees these drafts. Wraps the store, which leaves items with
// a draft alone when it reads the latest data again.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { SetEntry, Template, WorkoutExercise } from "@/lib/types";
import {
  DEFAULT_REST_SECONDS,
  setProblem,
  type TemplateInput,
} from "@/lib/validation";

type Drafts = {
  drafts: Record<string, unknown>;
  setDraft: (key: string, value: unknown, onlyIfNone?: boolean) => void;
  hasDraft: (key: string) => boolean;
};

const DraftsContext = createContext<Drafts | null>(null);

export function DraftsProvider({ children }: { children: React.ReactNode }) {
  const [drafts, setDrafts] = useState<Record<string, unknown>>({});
  const setDraft = useCallback(
    (key: string, value: unknown, onlyIfNone = false) => {
      setDrafts((current) => {
        if (onlyIfNone && key in current) return current;
        if (value === null) {
          if (!(key in current)) return current;
          const rest = { ...current };
          delete rest[key];
          return rest;
        }
        return { ...current, [key]: value };
      });
    },
    [],
  );
  // For code outside renders (e.g. a refresh when the tab is shown again).
  const latest = useRef(drafts);
  useEffect(() => {
    latest.current = drafts;
  }, [drafts]);
  const hasDraft = useCallback((key: string) => key in latest.current, []);
  return (
    <DraftsContext.Provider value={{ drafts, setDraft, hasDraft }}>
      {children}
    </DraftsContext.Provider>
  );
}

/**
 * The unsaved draft for `key` (e.g. "template:<id>"), or null when there are
 * no unsaved edits. Set it to null after Save or a confirmed Discard.
 * `restore` puts a draft back (e.g. after a failed save) unless a newer one
 * has been started since.
 */
export function useDraft<T>(
  key: string,
): [T | null, (value: T | null) => void, (value: T) => void] {
  const context = useContext(DraftsContext);
  if (!context) throw new Error("useDraft must be used inside <DraftsProvider>");
  const { drafts, setDraft } = context;
  const value = (drafts[key] as T | undefined) ?? null;
  const set = useCallback(
    (next: T | null) => setDraft(key, next),
    [key, setDraft],
  );
  const restore = useCallback(
    (previous: T) => setDraft(key, previous, true),
    [key, setDraft],
  );
  return [value, set, restore];
}

/** Whether `key` has unsaved edits right now (stable; safe in callbacks). */
export function useHasDraft(): (key: string) => boolean {
  const context = useContext(DraftsContext);
  if (!context) {
    throw new Error("useHasDraft must be used inside <DraftsProvider>");
  }
  return context.hasDraft;
}

// ─── Editor drafts ───────────────────────────────────────────

/**
 * A set as typed: text, so half-typed numbers ("62.") survive. `done` = ticked
 * (active workout only).
 */
export type DraftSet = { id: string; weight: string; reps: string; done?: boolean };

export type DraftExercise = {
  id: string;
  exerciseId: string;
  variationId: string | null;
  /** Rest override in seconds; null = the default rest. */
  restSeconds: number | null;
  sets: DraftSet[];
};

export type TemplateDraft = {
  name: string;
  defaultRestSeconds: number;
  exercises: DraftExercise[];
  /**
   * Editing a template: the saved version the edits started from. Its save
   * only goes through while the template is still at that version.
   */
  from?: Template;
};

export const EMPTY_TEMPLATE_DRAFT: TemplateDraft = {
  name: "",
  defaultRestSeconds: DEFAULT_REST_SECONDS,
  exercises: [],
};

export function toDraftExercises(exercises: WorkoutExercise[]): DraftExercise[] {
  return exercises.map((exercise) => ({
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    variationId: exercise.variationId,
    restSeconds: exercise.restSeconds,
    sets: exercise.sets.map((set) => ({
      id: set.id,
      weight: set.weight === null ? "" : String(set.weight),
      reps: set.reps === null ? "" : String(set.reps),
    })),
  }));
}

/** Typed text → number: "" = null, anything that isn't a number = NaN. */
export function parseNumber(text: string): number | null {
  const trimmed = text.trim().replace(",", ".");
  if (!trimmed) return null;
  return /^(\d+\.?\d*|\.\d+)$/.test(trimmed) ? Number(trimmed) : NaN;
}

/** A set can be ticked once it has a valid weight and reps. */
export function canTick(set: { weight: string; reps: string }): boolean {
  return (
    setProblem({ weight: parseNumber(set.weight), reps: parseNumber(set.reps) }) ===
    null
  );
}

export function fromDraftSet(set: DraftSet): SetEntry {
  return { id: set.id, weight: parseNumber(set.weight), reps: parseNumber(set.reps) };
}

export function templateInputFromDraft(draft: TemplateDraft): TemplateInput {
  return {
    name: draft.name,
    defaultRestSeconds: draft.defaultRestSeconds,
    exercises: draft.exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      restSeconds: exercise.restSeconds,
      sets: exercise.sets.map(fromDraftSet),
    })),
  };
}

/** True when two drafts would save the same thing. */
export function sameDraft(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

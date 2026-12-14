"use client";

// Unsaved edits (AGENTS.md → "Hidden pages keep their state"). Edit forms keep
// their draft here, in the signed-in layout, rather than only in page state:
// in-app links ask "Discard your changes?" first (components/leave-guard.tsx),
// but browser back/forward can't be asked about, and Next.js may drop a
// hidden page (more than 3 pages). A reload gets the browser's own prompt
// and still loses it. Lives inside the user-keyed StoreProvider, so another
// account never sees these drafts.

import { createContext, useCallback, useContext, useState } from "react";

import type { SetEntry, WorkoutExercise } from "@/lib/types";
import {
  DEFAULT_REST_SECONDS,
  setProblem,
  type TemplateInput,
} from "@/lib/validation";

type Drafts = {
  drafts: Record<string, unknown>;
  setDraft: (key: string, value: unknown, onlyIfNone?: boolean) => void;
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
  return (
    <DraftsContext.Provider value={{ drafts, setDraft }}>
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

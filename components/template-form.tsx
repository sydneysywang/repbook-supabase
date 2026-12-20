"use client";

import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState } from "react";

import { ExerciseEditor } from "@/components/exercise-editor";
import { useLeaveGuard } from "@/components/leave-guard";
import { NotFoundMessage } from "@/components/not-found-message";
import { PageHeader } from "@/components/page-header";
import { DefaultRestControl } from "@/components/rest-dialog";
import { problemSetInputId } from "@/components/set-row";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EMPTY_TEMPLATE_DRAFT,
  sameDraft,
  templateInputFromDraft,
  toDraftExercises,
  useDraft,
  type TemplateDraft,
} from "@/lib/drafts";
import { useStore } from "@/lib/store";
import type { Template } from "@/lib/types";
import {
  isValidRest,
  MAX_NAME_LENGTH,
  REST_RULE_MESSAGE,
  type TemplateProblem,
} from "@/lib/validation";

/** Create (no `templateId`) or edit a template. */
export function TemplateForm({ templateId }: { templateId?: string }) {
  return (
    <DataGate>
      <TemplateFormBody templateId={templateId} />
    </DataGate>
  );
}

function templateToDraft(template: Template): TemplateDraft {
  return {
    name: template.name,
    defaultRestSeconds: template.defaultRestSeconds,
    exercises: toDraftExercises(template.exercises),
    from: template,
  };
}

function TemplateFormBody({ templateId }: { templateId?: string }) {
  const store = useStore();
  const router = useRouter();
  const nameId = useId();

  // The draft holds unsaved edits only; with none, the form shows the latest
  // saved template, so it's never stale after a change elsewhere.
  const [draft, setDraft, restoreDraft] = useDraft<TemplateDraft>(
    `template:${templateId ?? "new"}`,
  );
  const saved = templateId
    ? store.templates.find((t) => t.id === templateId)
    : undefined;
  const base = saved ? templateToDraft(saved) : EMPTY_TEMPLATE_DRAFT;
  const current = draft ?? base;
  // Edits to a template deleted elsewhere have nowhere to go: don't guard
  // the not-found page with them (its links would ask a hidden dialog).
  const dirty = draft !== null && (!templateId || saved !== undefined);

  const [problem, setProblem] = useState<TemplateProblem | null>(null);
  // A blocked-save message is short-lived UI: clear it when hidden.
  useLayoutEffect(() => () => setProblem(null), []);

  const doneHref = templateId ? `/templates/${templateId}` : "/templates";
  const { requestLeave, dialog } = useLeaveGuard({
    dirty,
    onDiscard: () => {
      setDraft(null);
      setProblem(null);
    },
  });

  if (templateId && !saved) {
    return (
      <NotFoundMessage
        title="Template not found"
        description="It doesn't exist, or it has been deleted."
      />
    );
  }

  const change = (next: TemplateDraft) => {
    // Back to the saved version = no unsaved edits. `from` is left out: it
    // records the version the edits started from, which may be older than
    // the one on screen (e.g. the template was marked used meanwhile).
    const backToSaved = sameDraft(
      { ...next, from: undefined },
      { ...base, from: undefined },
    );
    setDraft(backToSaved ? null : next);
    setProblem(null);
  };

  const onSave = () => {
    const input = templateInputFromDraft(current);
    // If the save fails after we've left, the edits come back as a draft.
    const edits = current;
    const options = {
      onSaveFailed: () => restoreDraft(edits),
      // Changed in another tab meanwhile: the edits come back on top of its
      // latest version, to check and save again.
      onConflict: (merged: Template, latest: Template) =>
        restoreDraft({ ...templateToDraft(merged), from: latest }),
      from: current.from,
    };
    const result = templateId
      ? store.updateTemplate(templateId, input, options)
      : store.createTemplate(input, options);
    if (!result.ok) {
      setProblem({
        message: result.error,
        field: result.field,
        setId: result.setId,
      });
      focusProblem(result);
      return;
    }
    // The draft is done: coming back shows the saved template.
    setDraft(null);
    setProblem(null);
    router.push(doneHref);
  };

  /** Moves focus to what needs fixing. */
  const focusProblem = (where: { field?: "name"; setId?: string }) => {
    let id: string | null = null;
    if (where.field === "name") id = nameId;
    if (where.setId) id = problemSetInputId(current.exercises, where.setId);
    if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
  };

  return (
    <>
      <PageHeader
        title={templateId ? "Edit template" : "New template"}
        description={
          dirty ? "Unsaved changes" : "Exercises, sets, target numbers and rest."
        }
      />
      <form
        className="flex flex-col gap-8"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={nameId}>Name</Label>
          <Input
            id={nameId}
            value={current.name}
            maxLength={MAX_NAME_LENGTH + 20}
            onChange={(event) =>
              change({ ...current, name: event.target.value })
            }
            placeholder="e.g. Upper body A"
            autoComplete="off"
            aria-invalid={problem?.field === "name" || undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium leading-none">Default rest</span>
          <DefaultRestControl
            seconds={current.defaultRestSeconds}
            onSave={(defaultRestSeconds) => {
              if (!isValidRest(defaultRestSeconds)) return REST_RULE_MESSAGE;
              change({ ...current, defaultRestSeconds });
              return null;
            }}
          />
          <p className="text-sm text-muted-foreground">
            Between sets, unless an exercise sets its own (⋯ → Rest time).
          </p>
        </div>

        <ExerciseEditor
          exercises={current.exercises}
          onChange={(exercises) => change({ ...current, exercises })}
          problemSetId={problem?.setId}
          defaultRestSeconds={current.defaultRestSeconds}
        />

        <div className="flex flex-col gap-3 border-t border-foreground/15 pt-6">
          {problem && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {problem.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-w-40">
              Save template
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => requestLeave(doneHref)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>
      {dialog}
    </>
  );
}

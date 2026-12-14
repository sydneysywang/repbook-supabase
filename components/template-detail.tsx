"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Copy, Trash2 } from "lucide-react";

import { NotFoundMessage } from "@/components/not-found-message";
import { PageHeader } from "@/components/page-header";
import { DataGate } from "@/components/store-problem";
import { DeleteTemplateDialog } from "@/components/template-list";
import { Button } from "@/components/ui/button";
import { useDraft, type TemplateDraft } from "@/lib/drafts";
import { useStore } from "@/lib/store";
import { exerciseAndSetLabel, formatWeight, restLabel } from "@/lib/summary";

/** /templates/[id]: the template's exercises and sets; Edit, Clone, Delete. */
export function TemplateDetail({ templateId }: { templateId: string }) {
  return (
    <DataGate>
      <TemplateDetailBody templateId={templateId} />
    </DataGate>
  );
}

function TemplateDetailBody({ templateId }: { templateId: string }) {
  const store = useStore();
  const router = useRouter();
  const [draft, setDraft] = useDraft<TemplateDraft>(`template:${templateId}`);
  const [deleting, setDeleting] = useState(false);
  // Just deleted here: show nothing (not "not found") while leaving.
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The delete question and messages are short-lived UI.
  useLayoutEffect(
    () => () => {
      setDeleting(false);
      setError(null);
      setLeaving(false);
    },
    [],
  );

  const template = store.templates.find((t) => t.id === templateId);
  if (!template) {
    if (leaving) return null;
    return (
      <NotFoundMessage
        title="Template not found"
        description="It doesn't exist, or it has been deleted."
      />
    );
  }

  return (
    <>
      <PageHeader
        title={template.name}
        description={
          <span className="tabular-nums">
            {exerciseAndSetLabel(template.exercises)} · Rest{" "}
            {restLabel(template.defaultRestSeconds)}
          </span>
        }
      />

      <div className="mb-10 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button asChild className="min-w-40">
            <Link href={`/templates/${template.id}/edit`}>
              {draft ? "Continue editing" : "Edit"}
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const result = store.cloneTemplate(template.id);
              if (result.ok) router.push(`/templates/${result.value.id}`);
              else setError(result.error);
            }}
          >
            <Copy aria-hidden="true" strokeWidth={1.75} />
            Clone
          </Button>
          <Button variant="outline" onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden="true" strokeWidth={1.75} />
            Delete
          </Button>
        </div>
        {draft && (
          <p className="text-sm text-muted-foreground">
            You have unsaved edits to this template.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <ol className="flex flex-col gap-8">
        {template.exercises.map((exercise) => (
          <li
            key={exercise.id}
            className="flex flex-col gap-2 border-t border-foreground/15 pt-3"
          >
            <div className="flex flex-col">
              <h2 className="font-bold">
                {store.exerciseById(exercise.exerciseId)?.name ?? "Exercise"}
              </h2>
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
        ))}
      </ol>

      <DeleteTemplateDialog
        template={deleting ? template : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          setLeaving(true);
          setDraft(null);
          router.push("/templates");
        }}
      />
    </>
  );
}

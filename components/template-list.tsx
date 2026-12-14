"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { Copy, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";

import { Dialog } from "@/components/dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStore } from "@/lib/store";
import { exerciseAndSetLabel, templatesByRecentUse } from "@/lib/summary";
import type { Template } from "@/lib/types";
import { MAX_TEMPLATES, TEMPLATE_LIMIT_MESSAGE } from "@/lib/validation";

/** /templates: "x / 20", New template, and each template with ⋯ actions. */
export function TemplateList() {
  const { load, templates } = useStore();
  return (
    <>
      <PageHeader
        title="Templates"
        description={
          <span className="tabular-nums">
            {load.status === "ready" ? templates.length : "–"} / {MAX_TEMPLATES}
          </span>
        }
      />
      <DataGate>
        <TemplateListBody />
      </DataGate>
    </>
  );
}

function TemplateListBody() {
  const store = useStore();
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Menus, the delete question and messages are short-lived UI.
  useLayoutEffect(
    () => () => {
      setMenuFor(null);
      setDeleting(null);
      setMessage(null);
    },
    [],
  );

  const full = store.templates.length >= MAX_TEMPLATES;
  const templates = templatesByRecentUse(store.templates);

  return (
    <div className="flex flex-col gap-6">
      {full ? (
        <div className="flex flex-col items-start gap-2">
          <Button disabled>
            New template
          </Button>
          <p className="text-sm text-muted-foreground">
            {TEMPLATE_LIMIT_MESSAGE}
          </p>
        </div>
      ) : (
        <Button asChild className="self-start">
          <Link href="/templates/new">
            <span className="flex items-center gap-2">
              <Plus aria-hidden="true" strokeWidth={1.75} />
              New template
            </span>
          </Link>
        </Button>
      )}

      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}

      {templates.length === 0 ? (
        <EmptyState
          title="No templates yet"
          description="Save a routine you repeat, then start it in one tap."
        />
      ) : (
        <ul className="border-t border-foreground/15">
          {templates.map((template) => (
            <li
              key={template.id}
              className="flex items-center gap-2 border-b border-foreground/15"
            >
              <Link
                href={`/templates/${template.id}`}
                className="flex min-h-14 flex-1 flex-col justify-center py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="font-medium">{template.name}</span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {exerciseAndSetLabel(template.exercises)}
                </span>
              </Link>
              <DropdownMenu
                modal={false}
                open={menuFor === template.id}
                onOpenChange={(open) => setMenuFor(open ? template.id : null)}
              >
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`More for ${template.name}`}
                    className="shrink-0 text-muted-foreground"
                  >
                    <MoreHorizontal aria-hidden="true" strokeWidth={1.75} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild className="min-h-11">
                    <Link href={`/templates/${template.id}/edit`}>
                      <Pencil aria-hidden="true" strokeWidth={1.75} />
                      Edit
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-11"
                    onSelect={() => {
                      const result = store.cloneTemplate(template.id);
                      setMessage(
                        result.ok
                          ? `Added “${result.value.name}”.`
                          : result.error,
                      );
                    }}
                  >
                    <Copy aria-hidden="true" strokeWidth={1.75} />
                    Clone
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-11 text-destructive focus:text-destructive"
                    onSelect={() => setDeleting(template)}
                  >
                    <Trash2 aria-hidden="true" strokeWidth={1.75} />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}

      <DeleteTemplateDialog
        template={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(name) => {
          setDeleting(null);
          setMessage(`Deleted “${name}”.`);
        }}
      />
    </div>
  );
}

/** "Delete <name>?" with Delete and Cancel. Open while `template` is set. */
export function DeleteTemplateDialog({
  template,
  onClose,
  onDeleted,
}: {
  template: Template | null;
  onClose: () => void;
  onDeleted: (name: string) => void;
}) {
  const { deleteTemplate } = useStore();
  const [error, setError] = useState<string | null>(null);
  // An error message is short-lived UI: clear it when the page is hidden.
  useLayoutEffect(() => () => setError(null), []);
  return (
    <Dialog
      open={template !== null}
      onClose={() => {
        setError(null);
        onClose();
      }}
      title="Delete template?"
    >
      {template && (
        <div className="flex flex-col gap-5">
          <p>
            Delete <span className="font-medium">“{template.name}”</span>?
            Past workouts started from it are kept.
          </p>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                const result = deleteTemplate(template.id);
                if (result.ok) {
                  setError(null);
                  onDeleted(template.name);
                } else {
                  setError(result.error);
                }
              }}
            >
              Delete
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setError(null);
                onClose();
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

"use client";

import { useId, useState } from "react";
import { Check, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { Result } from "@/lib/store";
import { cn } from "@/lib/utils";
import { MAX_NAME_LENGTH } from "@/lib/validation";

/** Rename and delete for a user-made item (custom exercise or variation). */
export type RowActions = {
  onRename: (name: string) => Result;
  onDelete: () => Result;
};

/**
 * One choice in a picker: tap to select. User-made items also get a ⋯ menu
 * with Rename (inline form) and Delete (inline confirm).
 */
export function PickerRow({
  label,
  hint,
  selected = false,
  onSelect,
  actions,
}: {
  label: string;
  /** Small muted text after the name, e.g. "Custom". */
  hint?: string;
  selected?: boolean;
  onSelect: () => void;
  actions?: RowActions;
}) {
  const [mode, setMode] = useState<"view" | "rename" | "delete">("view");
  const [error, setError] = useState<string | null>(null);

  if (actions && mode === "rename") {
    return (
      <RenameForm
        label={label}
        onCancel={() => setMode("view")}
        onRename={(name) => {
          const result = actions.onRename(name);
          if (result.ok) setMode("view");
          return result;
        }}
      />
    );
  }

  if (actions && mode === "delete") {
    return (
      <li className="flex flex-col gap-3 border-b border-foreground/15 py-3">
        <p className="text-sm">
          Delete <span className="font-medium">“{label}”</span>? It disappears
          from pickers; past workouts keep its name.
        </p>
        <div className="flex gap-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              const result = actions.onDelete();
              if (result.ok) {
                setMode("view");
              } else {
                setError(result.error);
              }
            }}
          >
            Delete
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError(null);
              setMode("view");
            }}
          >
            Cancel
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </li>
    );
  }

  return (
    <li className="flex items-center border-b border-foreground/15">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "flex min-h-11 flex-1 items-center gap-2 py-2 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          selected && "font-medium",
        )}
      >
        <span className="flex-1">
          {label}
          {hint && (
            <span className="ml-2 text-xs text-muted-foreground">{hint}</span>
          )}
        </span>
        {selected && (
          <Check aria-label="Selected" className="size-4 shrink-0" strokeWidth={2} />
        )}
      </button>
      {actions && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`More for ${label}`}
              className="shrink-0 text-muted-foreground"
            >
              <MoreHorizontal aria-hidden="true" strokeWidth={1.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[80]">
            <DropdownMenuItem
              className="min-h-11"
              onSelect={() => setMode("rename")}
            >
              <Pencil aria-hidden="true" strokeWidth={1.75} />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11 text-destructive focus:text-destructive"
              onSelect={() => {
                setError(null);
                setMode("delete");
              }}
            >
              <Trash2 aria-hidden="true" strokeWidth={1.75} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

function RenameForm({
  label,
  onRename,
  onCancel,
}: {
  label: string;
  onRename: (name: string) => Result;
  onCancel: () => void;
}) {
  const [name, setName] = useState(label);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();

  return (
    <li className="border-b border-foreground/15 py-3">
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const result = onRename(name);
          if (!result.ok) setError(result.error);
        }}
      >
        <div className="flex gap-2">
          <Input
            autoFocus
            value={name}
            maxLength={MAX_NAME_LENGTH + 20}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                // Close only this form, not the picker.
                event.preventDefault();
                onCancel();
              }
            }}
            aria-label={`New name for ${label}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <Button type="submit" size="sm" arrow={false} className="h-11">
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11"
            onClick={onCancel}
          >
            Cancel
          </Button>
        </div>
        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        )}
      </form>
    </li>
  );
}

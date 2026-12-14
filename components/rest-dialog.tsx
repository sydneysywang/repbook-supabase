"use client";

import { useId, useLayoutEffect, useState } from "react";
import { Timer } from "lucide-react";

import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { restLabel, restSpokenLabel } from "@/lib/summary";
import { cn } from "@/lib/utils";
import { MAX_REST_SECONDS, parseRest } from "@/lib/validation";

/** One-tap rest times, in seconds. */
const QUICK_PICKS = [30, 60, 90, 120, 180];

/**
 * Asks for a rest time: quick picks (one tap saves) or typed seconds
 * ("90", or "1:30"), 0–600, 0 = no timer. With `defaultSeconds` (a
 * per-exercise override) it also offers "Use default", which saves null.
 * Its content mounts only while open, so it starts fresh each time.
 */
export function RestDialog({
  open,
  onClose,
  title,
  value,
  defaultSeconds,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** The current rest; null = uses the default (overrides only). */
  value: number | null;
  /** Set for an override: the default it falls back to. */
  defaultSeconds?: number;
  /** Returns a message when the value can't be saved. */
  onSave: (seconds: number | null) => string | null;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <RestForm
        value={value}
        defaultSeconds={defaultSeconds}
        onSave={onSave}
        onClose={onClose}
      />
    </Dialog>
  );
}

function RestForm({
  value,
  defaultSeconds,
  onSave,
  onClose,
}: {
  value: number | null;
  defaultSeconds?: number;
  onSave: (seconds: number | null) => string | null;
  onClose: () => void;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [text, setText] = useState(value === null ? "" : String(value));
  const [error, setError] = useState<string | null>(null);
  const isOverride = defaultSeconds !== undefined;

  const save = (seconds: number | null) => {
    const problem = onSave(seconds);
    if (problem) {
      setError(problem);
      return;
    }
    onClose();
  };

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // An empty override means "use the default".
        if (isOverride && !text.trim()) {
          save(null);
          return;
        }
        const parsed = parseRest(text);
        if (!parsed.ok) {
          setError(parsed.error);
          document.getElementById(inputId)?.focus();
          return;
        }
        save(parsed.seconds);
      }}
    >
      {isOverride && (
        <p className="text-muted-foreground">
          The rest after each ticked set of this exercise. Empty uses the
          workout’s default ({restLabel(defaultSeconds)}).
        </p>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick picks">
        {QUICK_PICKS.map((seconds) => (
          <Button
            key={seconds}
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={value === seconds}
            aria-label={restSpokenLabel(seconds)}
            className={cn(
              "min-w-14 tabular-nums",
              value === seconds && "bg-foreground/10",
            )}
            onClick={() => save(seconds)}
          >
            {restLabel(seconds)}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={inputId}>Seconds</Label>
        <Input
          id={inputId}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          placeholder={isOverride ? String(defaultSeconds) : "90"}
          className="max-w-32 tabular-nums"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
        />
        <p id={hintId} className="text-sm text-muted-foreground">
          0 to {MAX_REST_SECONDS} seconds. 0 means no timer.
        </p>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-w-32">
          Save
        </Button>
        {isOverride && value !== null && (
          <Button type="button" variant="outline" onClick={() => save(null)}>
            Use default ({restLabel(defaultSeconds)})
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/**
 * "Rest 1:30": the default rest of a workout or template, with a dialog to
 * change it. The dialog closes when the page is hidden (short-lived UI).
 */
export function DefaultRestControl({
  seconds,
  onSave,
}: {
  seconds: number;
  onSave: (seconds: number) => string | null;
}) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start tabular-nums"
        onClick={() => setOpen(true)}
        aria-label={`Default rest: ${restSpokenLabel(seconds)}. Change`}
      >
        <Timer aria-hidden="true" strokeWidth={1.75} />
        Rest {restLabel(seconds)}
      </Button>
      <RestDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Default rest"
        value={seconds}
        onSave={(value) =>
          // The default always has a value (only overrides can be empty).
          value === null ? null : onSave(value)
        }
      />
    </>
  );
}

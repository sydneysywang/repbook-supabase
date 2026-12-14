"use client";

import { useId, useState } from "react";
import { Plus, Search } from "lucide-react";

import { Dialog } from "@/components/dialog";
import { PickerRow } from "@/components/picker-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/types";
import { MAX_NAME_LENGTH, searchKey } from "@/lib/validation";

/**
 * Pick an exercise: search, grouped by muscle group, add a custom one, and
 * rename or delete custom ones from their ⋯ menu. Built-ins can't be changed.
 */
export function ExercisePicker({
  open,
  onClose,
  onSelect,
  title = "Choose an exercise",
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (exerciseId: string) => void;
  title?: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <ExercisePickerBody onSelect={onSelect} />
    </Dialog>
  );
}

function ExercisePickerBody({
  onSelect,
}: {
  onSelect: (exerciseId: string) => void;
}) {
  const store = useStore();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);

  const key = searchKey(query);
  const live = store.exercises.filter(
    (exercise) =>
      !exercise.deleted && (!key || searchKey(exercise.name).includes(key)),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search exercises"
          aria-label="Search exercises"
          className="pl-9"
        />
      </div>

      {adding ? (
        <NewExerciseForm
          initialName={query}
          onCancel={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            onSelect(id);
          }}
        />
      ) : (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden="true" strokeWidth={1.75} />
          New custom exercise
        </Button>
      )}

      {live.length === 0 ? (
        <p className="text-muted-foreground">
          No exercise matches “{query.trim()}”. Add it as a custom exercise.
        </p>
      ) : (
        MUSCLE_GROUPS.map((group) => {
          const inGroup = live.filter((e) => e.muscleGroup === group);
          if (inGroup.length === 0) return null;
          return (
            <section key={group} aria-label={group}>
              <h3 className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <span aria-hidden="true" className="mr-1.5">
                  ✱
                </span>
                {group}
              </h3>
              <ul className="border-t border-foreground/15">
                {inGroup.map((exercise) => (
                  <PickerRow
                    key={exercise.id}
                    label={exercise.name}
                    hint={exercise.builtIn ? undefined : "Custom"}
                    onSelect={() => onSelect(exercise.id)}
                    actions={
                      exercise.builtIn
                        ? undefined
                        : {
                            onRename: (name) =>
                              store.renameCustomExercise(exercise.id, name),
                            onDelete: () =>
                              store.deleteCustomExercise(exercise.id),
                          }
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

function NewExerciseForm({
  initialName,
  onCancel,
  onAdded,
}: {
  initialName: string;
  onCancel: () => void;
  onAdded: (exerciseId: string) => void;
}) {
  const { addCustomExercise } = useStore();
  const [name, setName] = useState(initialName.trim());
  const [group, setGroup] = useState<MuscleGroup | "">("");
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  return (
    <form
      className="flex flex-col gap-3 border-y border-foreground/15 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!group) {
          setError("Pick a muscle group.");
          return;
        }
        const result = addCustomExercise(name, group);
        if (result.ok) onAdded(result.value.id);
        else setError(result.error);
      }}
    >
      <p className="font-bold">
        <span aria-hidden="true" className="mr-2">
          ✱
        </span>
        New custom exercise
      </p>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          id={`${id}-name`}
          autoFocus
          value={name}
          maxLength={MAX_NAME_LENGTH + 20}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          placeholder="e.g. Cable Lateral Raise"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-group`}>Muscle group</Label>
        <select
          id={`${id}-group`}
          value={group}
          onChange={(event) => {
            setGroup(event.target.value as MuscleGroup);
            setError(null);
          }}
          className="h-11 w-full rounded border border-input bg-card px-3 text-base text-card-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
        >
          <option value="" disabled>
            Choose…
          </option>
          {MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit">Add exercise</Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

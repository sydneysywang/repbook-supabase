"use client";

import { useState } from "react";

import { Dialog } from "@/components/dialog";
import { PickerRow } from "@/components/picker-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { MAX_NAME_LENGTH } from "@/lib/validation";

/**
 * Pick a variation of one exercise (or none), add a new one, and rename or
 * delete existing ones from their ⋯ menu. Deleted variations are hidden here.
 */
export function VariationPicker({
  open,
  onClose,
  exerciseId,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  exerciseId: string;
  selectedId: string | null;
  onSelect: (variationId: string | null) => void;
}) {
  const { exerciseById } = useStore();
  const exerciseName = exerciseById(exerciseId)?.name ?? "Exercise";
  return (
    <Dialog open={open} onClose={onClose} title={`Variation · ${exerciseName}`}>
      <VariationPickerBody
        exerciseId={exerciseId}
        selectedId={selectedId}
        onSelect={onSelect}
      />
    </Dialog>
  );
}

function VariationPickerBody({
  exerciseId,
  selectedId,
  onSelect,
}: {
  exerciseId: string;
  selectedId: string | null;
  onSelect: (variationId: string | null) => void;
}) {
  const store = useStore();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const variations = store.variations.filter(
    (v) => v.exerciseId === exerciseId && !v.deleted,
  );

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const result = store.addVariation(exerciseId, name);
          if (result.ok) {
            setName("");
            onSelect(result.value.id);
          } else {
            setError(result.error);
          }
        }}
      >
        <div className="flex gap-2">
          <Input
            value={name}
            maxLength={MAX_NAME_LENGTH + 20}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder="New variation, e.g. Glute Drive"
            aria-label="New variation name"
          />
          <Button type="submit" arrow={false}>
            Add
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          A variation is your version of this exercise, like a specific machine
          at one gym.
        </p>
      </form>

      <ul className="border-t border-foreground/15">
        <PickerRow
          label="No variation"
          selected={selectedId === null}
          onSelect={() => onSelect(null)}
        />
        {variations.map((variation) => (
          <PickerRow
            key={variation.id}
            label={variation.name}
            selected={selectedId === variation.id}
            onSelect={() => onSelect(variation.id)}
            actions={{
              onRename: (newName) => store.renameVariation(variation.id, newName),
              onDelete: () => store.deleteVariation(variation.id),
            }}
          />
        ))}
      </ul>
    </div>
  );
}

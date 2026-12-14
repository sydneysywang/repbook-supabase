"use client";

import { useLayoutEffect, useState } from "react";

import { ExercisePicker } from "@/components/exercise-picker";
import { DataGate } from "@/components/store-problem";
import { Button } from "@/components/ui/button";
import { VariationPicker } from "@/components/variation-picker";
import { useStore } from "@/lib/store";

/**
 * Browse exercises and manage custom exercises and variations: opens the
 * ExercisePicker, then the VariationPicker for the chosen exercise. The
 * template and workout editors (T3.2, T4.1) open the same pickers.
 */
export function ExerciseBrowser() {
  return (
    <section className="mt-12 flex flex-col items-start gap-3 border-t border-foreground/15 pt-6">
      <h2 className="font-bold">
        <span aria-hidden="true" className="mr-2">
          ✱
        </span>
        Exercises
      </h2>
      <DataGate>
        <ExerciseBrowserBody />
      </DataGate>
    </section>
  );
}

function ExerciseBrowserBody() {
  const { exerciseById, variationById } = useStore();
  const [picking, setPicking] = useState<"exercise" | "variation" | null>(null);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [variationId, setVariationId] = useState<string | null>(null);

  // Open pickers are short-lived UI: close them when the page is hidden.
  useLayoutEffect(() => () => setPicking(null), []);

  const exercise = exerciseId ? exerciseById(exerciseId) : undefined;
  const variation = variationId ? variationById(variationId) : undefined;

  return (
    <>
      <p className="text-muted-foreground">
        Add your own exercises and gym-specific variations, like “Glute Drive”
        for Hip Thrust Machine.
      </p>
      {exercise && !exercise.deleted && (
        <p>
          Last picked: <span className="font-medium">{exercise.name}</span>
          {variation && !variation.deleted && <> · {variation.name}</>}
        </p>
      )}
      <Button variant="outline" onClick={() => setPicking("exercise")}>
        Browse exercises
      </Button>

      <ExercisePicker
        open={picking === "exercise"}
        onClose={() => setPicking(null)}
        onSelect={(id) => {
          setExerciseId(id);
          setVariationId(null);
          setPicking("variation");
        }}
      />
      {exerciseId && (
        <VariationPicker
          open={picking === "variation"}
          onClose={() => setPicking(null)}
          exerciseId={exerciseId}
          selectedId={variationId}
          onSelect={(id) => {
            setVariationId(id);
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

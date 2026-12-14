"use client";

import { useParams } from "next/navigation";

import { WorkoutDetail } from "@/components/workout-detail";

// Client page: with Cache Components the id is runtime data (AGENTS.md).
export default function PastWorkoutPage() {
  const { id } = useParams<{ id: string }>();
  return <WorkoutDetail key={id} workoutId={id} />;
}

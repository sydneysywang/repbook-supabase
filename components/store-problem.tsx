"use client";

import Link from "next/link";
import { X } from "lucide-react";

import { useResumeBarShown } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { useStore, type StoreProblem } from "@/lib/store";
import { cn } from "@/lib/utils";

/** The words for a failed load or save; a timed-out session links to sign-in. */
export function StoreProblemText({ problem }: { problem: StoreProblem }) {
  if (problem.kind === "session") {
    return (
      <>
        Your session timed out. Please{" "}
        <Link
          href="/auth/login"
          className="font-medium underline underline-offset-4 hover:decoration-2"
        >
          sign in again
        </Link>
        .
      </>
    );
  }
  return <>{problem.message}</>;
}

/**
 * Shows the last failed save (already rolled back) until dismissed. Floats
 * above the phone dock, at the bottom of the column on a laptop.
 */
export function SaveProblemBanner() {
  const { saveProblem, dismissSaveProblem } = useStore();
  // Sits above the resume bar too, when it's shown.
  const resumeShown = useResumeBarShown();
  if (!saveProblem) return null;
  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-3 z-[70] mx-auto max-w-[616px]",
        resumeShown
          ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+7.5rem)] md:bottom-20"
          : "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] md:bottom-6",
      )}
    >
      <div
        role="alert"
        className="pointer-events-auto flex items-start gap-2 rounded border border-destructive/60 bg-card py-2 pl-4 pr-1 text-sm text-card-foreground shadow-lg"
      >
        <p className="flex-1 py-2">
          <StoreProblemText problem={saveProblem} />
        </p>
        <Button
          variant="ghost"
          size="icon"
          onClick={dismissSaveProblem}
          aria-label="Dismiss message"
        >
          <X aria-hidden="true" strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  );
}

/**
 * Shows a short loading state until the user's data has loaded, or what went
 * wrong (with Retry); then the page.
 */
export function DataGate({ children }: { children: React.ReactNode }) {
  const { load, retryLoad } = useStore();
  if (load.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }
  if (load.status === "error") {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>
          <StoreProblemText problem={load.problem} />
        </p>
        {load.problem.kind !== "session" && (
          <Button variant="outline" onClick={retryLoad}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  return <>{children}</>;
}

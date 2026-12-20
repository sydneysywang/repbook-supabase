"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Glow } from "@/components/glow";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { isOfflineError } from "@/lib/auth-errors";

// Errors while showing a page, including the signed-in layout's session
// check. "Can't reach the server" (getCurrentUser() in lib/auth.ts) gets its
// own message, so being offline doesn't look like being signed out. Has its
// own simple frame, like app/not-found.tsx: the app shell may be what failed.
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const offline = isOfflineError(error);

  useEffect(() => {
    if (!offline) console.error(error);
  }, [error, offline]);

  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      <div className="mx-auto flex min-h-svh w-full max-w-xl flex-col px-6 py-6">
        <header className="flex items-center border-b border-foreground/15 pb-4">
          <Link href="/" aria-label="Repbook home">
            <Wordmark />
          </Link>
        </header>
        <main className="flex-1 pb-12 pt-[10vh]">
          <div className="relative flex flex-col items-start gap-6">
            <Glow />
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
                <span aria-hidden="true" className="mr-2 text-foreground">
                  ✱
                </span>
                {offline ? "Offline" : "Error"}
              </p>
              <h1 className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">
                {offline ? "Can't reach the server" : "Something went wrong"}
              </h1>
              <p className="text-muted-foreground">
                {offline
                  ? "Check your connection and try again."
                  : "Please try again."}
              </p>
            </div>
            <Button className="min-w-48" onClick={() => retry()}>
              Try again
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}

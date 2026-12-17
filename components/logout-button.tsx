"use client";

import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/auth-errors";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSaveWorkoutNow } from "@/lib/store";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

export function LogoutButton({
  variant = "outline",
  size,
  compact = false,
}: {
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  /** In a bar: the error floats below instead of pushing the layout. */
  compact?: boolean;
}) {
  const router = useRouter();
  const saveWorkoutNow = useSaveWorkoutNow();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // With Cache Components, Next.js keeps this page alive but hidden (React
  // <Activity>) after navigating away. Reset when hidden so coming back
  // doesn't show a stale "Signing out…" state or an old error.
  useLayoutEffect(() => {
    return () => {
      setIsLoading(false);
      setError(null);
    };
  }, []);

  const logout = async () => {
    setError(null);
    setIsLoading(true);
    // Workout edits typed just now are still waiting to be saved: send them
    // while signed in, or they're lost.
    await saveWorkoutNow();
    const supabase = createClient();
    // This device only: other devices (maybe mid-workout) stay signed in.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      // Still signed in: going to /auth/login would only bounce back to Home.
      setError(friendlyAuthError(error));
      setIsLoading(false);
      return;
    }
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        compact ? "relative items-end" : "items-start",
      )}
    >
      <Button
        variant={variant}
        size={size}
        onClick={logout}
        disabled={isLoading}
        // An edit form with unsaved changes asks first (leave-guard.tsx).
        data-leave-guard
      >
        {isLoading ? "Signing out..." : "Sign out"}
      </Button>
      {error && (
        <p
          role="alert"
          className={cn(
            "text-sm font-medium text-destructive",
            compact &&
              "absolute right-0 top-full mt-1 w-max max-w-xs rounded border bg-card px-3 py-2",
          )}
        >
          {error}
        </p>
      )}
    </div>
  );
}

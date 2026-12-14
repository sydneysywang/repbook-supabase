"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  friendlyAuthError,
  isNetworkError,
  MIN_PASSWORD_LENGTH,
  passwordProblem,
} from "@/lib/auth-errors";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/components/auth-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { isAuthError } from "@supabase/supabase-js";

// On this page a lost session means the reset link no longer works.
function isSessionError(error: unknown) {
  return (
    isAuthError(error) &&
    (error.name === "AuthSessionMissingError" ||
      error.code === "session_not_found" ||
      error.code === "session_expired" ||
      error.code === "refresh_token_not_found")
  );
}

export function UpdatePasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const [linkExpired, setLinkExpired] = useState(false);

  // With Cache Components, Next.js keeps this page alive but hidden (React
  // <Activity>) after navigating away. Reset when hidden so coming back shows
  // a fresh form, not a stale "…ing" state or a typed password.
  useLayoutEffect(() => {
    return () => {
      setPassword("");
      setError(null);
      setLinkExpired(false);
      setIsLoading(false);
    };
  }, []);

  const handleUpdatePassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError(null);
    setLinkExpired(false);

    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      // The reset link (via /auth/confirm) signed the user in; without that
      // session there's nobody to update.
      // Any failure other than a network one means the session from the
      // link is gone (expired, refresh token missing, signed out elsewhere).
      const { data, error: claimsError } = await supabase.auth.getClaims();
      if (claimsError && isNetworkError(claimsError)) throw claimsError;
      if (claimsError || !data?.claims) {
        setLinkExpired(true);
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.push("/");
      router.refresh();
    } catch (error: unknown) {
      if (isSessionError(error)) {
        setLinkExpired(true);
        return;
      }
      setError(friendlyAuthError(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-8", className)} {...props}>
      <AuthHeading
        title="Set a new password"
        description="Please enter your new password below."
      />
      <form onSubmit={handleUpdatePassword}>
        <div className="flex flex-col gap-6">
          <div className="grid gap-2">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="password-hint"
              placeholder="New password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p id="password-hint" className="text-xs text-muted-foreground">
              At least {MIN_PASSWORD_LENGTH} characters.
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          {linkExpired && (
            <p role="alert" className="text-sm font-medium text-destructive">
              This reset link has expired or was already used.{" "}
              <Link
                href="/auth/forgot-password"
                className="underline underline-offset-4"
              >
                Request a new one
              </Link>
              .
            </p>
          )}
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Saving..." : "Save new password"}
          </Button>
        </div>
      </form>
    </div>
  );
}

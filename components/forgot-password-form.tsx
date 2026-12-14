"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/components/auth-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // With Cache Components, Next.js keeps this page alive but hidden (React
  // <Activity>) after navigating away. Reset when hidden so coming back shows
  // a fresh form, not a stale "…ing" state or a typed password.
  useLayoutEffect(() => {
    return () => {
      setSuccess(false);
      setError(null);
      setIsLoading(false);
    };
  }, []);

  const handleForgotPassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      // The emailed link goes through /auth/confirm (which signs the user in)
      // to the page that sets the new password. The URL must be allowed in
      // Supabase: Authentication → URL Configuration → Redirect URLs.
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/confirm?next=/auth/update-password`,
        },
      );
      if (error) throw error;
      setSuccess(true);
    } catch (error: unknown) {
      setError(friendlyAuthError(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-8", className)} {...props}>
      {success ? (
        <>
          <AuthHeading
            title="Check your email"
            description="Password reset instructions sent."
          />
          <p className="border-t border-foreground/15 pt-4 text-sm text-muted-foreground">
            If you registered using your email and password, you will receive a
            password reset email.
          </p>
          <p className="text-sm">
            <Link
              href="/auth/login"
              className="font-medium underline underline-offset-4"
            >
              Back to log in
            </Link>
          </p>
        </>
      ) : (
        <>
          <AuthHeading
            title="Reset your password"
            description="Type in your email and we'll send you a link to reset your password."
          />
          <form onSubmit={handleForgotPassword}>
            <div className="flex flex-col gap-6">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {error && (
                <p
                  role="alert"
                  className="text-sm font-medium text-destructive"
                >
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Sending..." : "Send reset email"}
              </Button>
            </div>
            <div className="mt-6 border-t border-foreground/15 pt-4 text-sm text-muted-foreground">
              Remembered it?{" "}
              <Link
                href="/auth/login"
                className="font-medium text-foreground underline underline-offset-4"
              >
                Log in
              </Link>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

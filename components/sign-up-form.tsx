"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  friendlyAuthError,
  MIN_PASSWORD_LENGTH,
  passwordProblem,
} from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/components/auth-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";

export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // With Cache Components, Next.js keeps this page alive but hidden (React
  // <Activity>) after navigating away. Reset when hidden so coming back shows
  // a fresh form, not a stale "…ing" state or a typed password.
  useLayoutEffect(() => {
    return () => {
      setPassword("");
      setRepeatPassword("");
      setError(null);
      setIsLoading(false);
    };
  }, []);

  const router = useRouter();

  const handleSignUp = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    // Checked here so nothing is sent (and no account made) until it's right.
    const problem = passwordProblem(password, repeatPassword);
    if (problem) {
      setError(problem);
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // The confirmation link signs the user in and lands on Home.
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/`,
        },
      });
      if (error) throw error;
      // With email confirmation on, Supabase doesn't report a taken email as
      // an error (so emails can't be probed); it returns a user with no
      // identities instead, and sends no email.
      if (data.user && data.user.identities?.length === 0) {
        setError("That email is already registered. Try logging in instead.");
        return;
      }
      // With email confirmation off, the user is signed in straight away.
      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }
      router.push("/auth/sign-up-success");
    } catch (error: unknown) {
      setError(friendlyAuthError(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-8", className)} {...props}>
      <AuthHeading
        title="Start your logbook."
        description="Create your Repbook account."
      />
      <form onSubmit={handleSignUp}>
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
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password">Password</Label>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="password-hint"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p id="password-hint" className="text-xs text-muted-foreground">
              At least {MIN_PASSWORD_LENGTH} characters.
            </p>
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="repeat-password">Repeat password</Label>
            </div>
            <Input
              id="repeat-password"
              type="password"
              autoComplete="new-password"
              required
              value={repeatPassword}
              onChange={(e) => setRepeatPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Creating an account..." : "Sign up"}
          </Button>
        </div>
        <div className="mt-6 border-t border-foreground/15 pt-4 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Log in
          </Link>
        </div>
      </form>
    </div>
  );
}

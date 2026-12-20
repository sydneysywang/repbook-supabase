import { redirect } from "next/navigation";
import { cache } from "react";

import { isNetworkError, offlineError } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
};

/**
 * The signed-in user, or null. Uses getClaims(), which verifies the JWT,
 * never getSession(). Reads cookies, so call it inside a <Suspense> boundary.
 * Cached per request so several components can ask without extra work.
 *
 * Throws offlineError() when Supabase can't be reached (e.g. an expired
 * access token that couldn't be refreshed): the session may be fine, so
 * app/error.tsx shows a connection message instead of the login page.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error && isNetworkError(error)) throw offlineError(error);
  if (error || !claims?.sub) return null;
  return { id: claims.sub, email: claims.email ?? "" };
});

/** The signed-in user; redirects to /auth/login when signed out. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  return user;
}

"use server";

import { redirect } from "next/navigation";

import { type AuthErrorCode } from "@/lib/auth-errors";
import { emailOtpType, safeNext } from "@/lib/confirm-link";
import { createClient } from "@/lib/supabase/server";

/**
 * The "Confirm" button on /auth/confirm. The one-time token is only used
 * here, on a POST, never when the link is merely opened: email security
 * scanners open every link in an email, and a GET exchange let them use up
 * the token before the user clicked. Server Actions also check that the
 * request comes from this site (Origin vs Host), so another site can't sign
 * someone in to an account of its choosing.
 *
 * No user check: signing in is what this does. Every field comes from the
 * form, so each is checked again here.
 */
export async function confirmEmailLink(formData: FormData) {
  const token_hash = field(formData, "token_hash");
  const type = emailOtpType(field(formData, "type"));
  const code = field(formData, "code");
  const next = safeNext(field(formData, "next"));

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    // A password-reset link must always lead to choosing a new password,
    // whatever `next` says (or doesn't).
    if (!error) redirect(type === "recovery" ? "/auth/update-password" : next);
    redirect(errorPage("link-expired"));
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    // resetPasswordForEmail() tags its PKCE verifier as a recovery, so a
    // reset link reaches the new-password form even if `next` was lost.
    // auth-js returns `redirectType` here but leaves it out of its types.
    const { redirectType } = data as { redirectType?: string | null };
    if (!error) {
      redirect(redirectType === "recovery" ? "/auth/update-password" : next);
    }
    redirect(errorPage("link-expired-or-other-browser"));
  }

  redirect(errorPage("link-incomplete"));
}

function field(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" && value !== "" ? value : null;
}

// The error page maps these codes to fixed messages (app/auth/error/page.tsx).
function errorPage(code: AuthErrorCode) {
  return `/auth/error?error=${code}`;
}

import { createClient } from "@/lib/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";
import { type AuthErrorCode } from "@/lib/auth-errors";

// Email links (sign-up confirmation, password reset) land here. Two link
// styles are supported:
// - token_hash + type: the recommended email templates, e.g.
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email (sign-up)
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery (reset);
//   works in any browser. These links carry no `next`, so a recovery link
//   always goes to /auth/update-password (see below).
// - code: Supabase's default template (PKCE); works in the browser that
//   started the sign-up or reset. `next` comes from the form's redirect URL;
//   a reset link always goes to /auth/update-password.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"), request.url);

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

// The error page maps these codes to fixed messages (app/auth/error/page.tsx).
function errorPage(code: AuthErrorCode) {
  return `/auth/error?error=${code}`;
}

// Only same-site paths, so the link can't send people to another website.
// Browsers drop tabs and newlines from URLs, so "/\t/evil.com" would become
// "//evil.com": reject control characters and backslashes anywhere, then
// check the resolved address is still on this site and not "//…".
function safeNext(next: string | null, requestUrl: string): string {
  if (!next || !next.startsWith("/")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return "/";
  const base = new URL(requestUrl);
  const url = new URL(next, base);
  if (url.origin !== base.origin) return "/";
  // Dot segments collapse ("/.//evil.com" → "//evil.com"), and a path that
  // starts with "//" is read by the browser as another website.
  if (url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}

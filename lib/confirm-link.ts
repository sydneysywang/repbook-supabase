import { type EmailOtpType } from "@supabase/supabase-js";

// Helpers for /auth/confirm (page + Server Action). Pure, so they're tested
// in lib/confirm-link.test.ts.

const EMAIL_OTP_TYPES: readonly EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/** The `type` from an email link, or null if it isn't one Supabase sends. */
export function emailOtpType(value: string | null): EmailOtpType | null {
  return EMAIL_OTP_TYPES.find((type) => type === value) ?? null;
}

/**
 * True for a password-reset link: `type=recovery` (token_hash links) or the
 * `next` the forgot-password form puts on its PKCE link.
 */
export function isResetLink(type: string | null, next: string | null) {
  return type === "recovery" || next === "/auth/update-password";
}

// Any fixed origin works: only "is it still this origin?" matters.
const BASE = "http://repbook.invalid";

/**
 * Only same-site paths, so the link can't send people to another website.
 * Browsers drop tabs and newlines from URLs, so "/\t/evil.com" would become
 * "//evil.com": reject control characters and backslashes anywhere, then
 * check the resolved address is still on this site and not "//…".
 */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return "/";
  const url = new URL(next, BASE);
  if (url.origin !== BASE) return "/";
  // Dot segments collapse ("/.//evil.com" → "//evil.com"), and a path that
  // starts with "//" is read by the browser as another website.
  if (url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}

import { isAuthError } from "@supabase/supabase-js";

export const MIN_PASSWORD_LENGTH = 8;

/** A password problem to show before sending anything, or null if it's fine. */
export function passwordProblem(
  password: string,
  repeatPassword?: string,
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (repeatPassword !== undefined && password !== repeatPassword) {
    return "Passwords don't match.";
  }
  return null;
}

/** True for a network failure (the request never got an answer). */
export function isNetworkError(error: unknown): boolean {
  if (isAuthError(error)) {
    return error.name === "AuthRetryableFetchError" || error.status === 0;
  }
  return error instanceof TypeError;
}

/**
 * Digest of the error thrown when the server can't reach Supabase to check
 * the session (see getCurrentUser() in lib/auth.ts). Next.js keeps a digest
 * already set on a thrown error and, unlike the message, passes it to error
 * boundaries in production too, so app/error.tsx can tell "offline" apart
 * from a bug.
 */
export const OFFLINE_DIGEST = "repbook-offline";

/**
 * Request header the proxy adds when it couldn't reach Supabase, so
 * getCurrentUser() fails fast instead of waiting out a second round of
 * refresh retries (about 25 s each).
 */
export const OFFLINE_HEADER = "x-repbook-offline";

/** An error for "can't reach the server", tagged with OFFLINE_DIGEST. */
export function offlineError(cause: unknown): Error {
  return Object.assign(new Error("Can't reach the server.", { cause }), {
    digest: OFFLINE_DIGEST,
  });
}

/** True for an error made by offlineError() (also after crossing to the client). */
export function isOfflineError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    error.digest === OFFLINE_DIGEST
  );
}

/** Turns a Supabase Auth (or network) error into a short, plain message. */
export function friendlyAuthError(error: unknown): string {
  if (isAuthError(error)) {
    switch (error.code) {
      case "user_already_exists":
      case "email_exists":
        return "That email is already registered. Try logging in instead.";
      case "invalid_credentials":
        return "Wrong email or password.";
      case "email_not_confirmed":
        return "Please confirm your email first: check your inbox for the link.";
      case "weak_password":
        return `That password is too weak. Use at least ${MIN_PASSWORD_LENGTH} characters.`;
      case "same_password":
        return "The new password must be different from the old one.";
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return "Too many attempts. Please wait a few minutes and try again.";
      case "email_address_invalid":
        return "That email address doesn't look right.";
      case "session_not_found":
      case "session_expired":
      case "refresh_token_not_found":
        return "Your session has expired. Please sign in again.";
    }
    // Network failures come back as retryable fetch errors with status 0.
    if (isNetworkError(error)) return networkMessage;
    return error.message;
  }
  if (isNetworkError(error)) return networkMessage;
  return "Something went wrong. Please try again.";
}

const networkMessage =
  "Can't reach the server. Check your connection and try again.";

/** Codes /auth/confirm passes to /auth/error. Only these are shown. */
export const AUTH_ERROR_MESSAGES = {
  "link-expired": "This link has expired or was already used.",
  "link-expired-or-other-browser":
    "This link has expired, was already used, or was opened in a different browser from the one you started in.",
  "link-incomplete": "This link is incomplete. Try copying the whole link.",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERROR_MESSAGES;

/** The message for an /auth/error code; anything else gets a generic one. */
export function authErrorMessage(code: string | undefined): string {
  if (code && Object.hasOwn(AUTH_ERROR_MESSAGES, code)) {
    return AUTH_ERROR_MESSAGES[code as AuthErrorCode];
  }
  return "An unspecified error occurred.";
}

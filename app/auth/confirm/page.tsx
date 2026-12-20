import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthHeading } from "@/components/auth-heading";
import { emailOtpType, isResetLink } from "@/lib/confirm-link";

import { ConfirmLinkForm } from "./confirm-link-form";

// Email links (sign-up confirmation, password reset) land here. Opening the
// link only shows a button; the token is used when the user clicks it
// (confirmEmailLink in ./actions.ts), so email scanners that open links
// can't use it up. Two link styles are supported:
// - token_hash + type: the recommended email templates, e.g.
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email (sign-up)
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery (reset);
//   works in any browser. These links carry no `next`, so a recovery link
//   always goes to /auth/update-password.
// - code: Supabase's default template (PKCE); works in the browser that
//   started the sign-up or reset. `next` comes from the form's redirect URL;
//   a reset link always goes to /auth/update-password. (With this style
//   Supabase uses the email token itself before redirecting here, so the
//   button can't protect it from scanners; use the token_hash templates.)

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

async function ConfirmContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const fields = {
    token_hash: one(params.token_hash),
    type: one(params.type),
    code: one(params.code),
    next: one(params.next),
  };

  if (!(fields.token_hash && emailOtpType(fields.type)) && !fields.code) {
    redirect("/auth/error?error=link-incomplete");
  }

  const reset = isResetLink(fields.type, fields.next);
  return (
    <div className="flex flex-col gap-8">
      <AuthHeading
        title={reset ? "Reset your password" : "Confirm your email"}
        description={
          reset
            ? "Continue to choose a new password."
            : "One click to confirm your account and sign in."
        }
      />
      <div className="border-t border-foreground/15 pt-4">
        <ConfirmLinkForm
          fields={fields}
          label={reset ? "Continue" : "Confirm and sign in"}
        />
      </div>
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading…</p>}
    >
      <ConfirmContent searchParams={searchParams} />
    </Suspense>
  );
}

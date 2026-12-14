import Link from "next/link";
import { Suspense } from "react";

import { AuthHeading } from "@/components/auth-heading";
import { authErrorMessage } from "@/lib/auth-errors";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  // Only fixed messages: the address can't put its own text on this page.
  return (
    <p className="text-sm text-muted-foreground">
      {authErrorMessage(params?.error)}
    </p>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="flex flex-col gap-8">
      <AuthHeading title="Sorry, something went wrong." />
      <div className="flex flex-col gap-4 border-t border-foreground/15 pt-4">
        <Suspense>
          <ErrorContent searchParams={searchParams} />
        </Suspense>
        <p className="text-sm text-muted-foreground">
          If an email link didn&apos;t work, it may have expired or been used
          already.{" "}
          <Link
            href="/auth/login"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}

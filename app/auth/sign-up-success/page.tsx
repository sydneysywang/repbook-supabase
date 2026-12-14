import Link from "next/link";

import { AuthHeading } from "@/components/auth-heading";

export default function Page() {
  return (
    <div className="flex flex-col gap-8">
      <AuthHeading
        title="Check your email"
        description="One more step to finish signing up."
      />
      <div className="flex flex-col gap-4 border-t border-foreground/15 pt-4">
        <p className="text-sm text-muted-foreground">
          We&apos;ve sent you an email with a confirmation link. Open it and
          click the link: it confirms your account, signs you in and takes you
          to Repbook.
        </p>
        <p className="text-sm text-muted-foreground">
          No email after a few minutes? Check your spam folder.
        </p>
        <p className="text-sm text-muted-foreground">
          Already confirmed?{" "}
          <Link
            href="/auth/login"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

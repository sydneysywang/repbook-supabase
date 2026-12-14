import { Suspense } from "react";

import { GlowOrb } from "@/components/glow";
import { LogoutButton } from "@/components/logout-button";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/lib/auth";

export default function AboutPage() {
  return (
    <div className="flex flex-col gap-10">
      {/* Big moment: the orb sits behind the short message only, so the
          details below stay on the plain page. */}
      <div className="relative isolate flex min-h-[18rem] flex-col items-center justify-center gap-3 text-center">
        <GlowOrb size="compact" className="opacity-75 blur-[40px]" />
        <Wordmark className="text-5xl" />
        <p className="text-lg font-medium">Log fast. Rest right. Train calm.</p>
      </div>

      <section className="flex flex-col gap-3 border-t border-foreground/15 pt-6">
        <h2 className="font-bold">
          <span aria-hidden="true" className="mr-2">
            ✱
          </span>
          What Repbook is
        </h2>
        <p className="text-muted-foreground">
          A simple workout logger for busy people who train a few times a week,
          often at different gyms. Log your sets quickly, see what you lifted
          last time, and rest the right amount between sets.
        </p>
      </section>

      <section className="flex flex-col gap-3 border-t border-foreground/15 pt-6">
        <h2 className="font-bold">
          <span aria-hidden="true" className="mr-2">
            ✱
          </span>
          Where your data lives
        </h2>
        <p className="text-muted-foreground">
          Your workouts, templates and exercises are stored in a Supabase
          database, tied to your account. Only you can see them, on any device
          where you sign in.
        </p>
      </section>

      <section className="flex flex-col items-start gap-4 border-t border-foreground/15 pt-6">
        <Suspense
          fallback={<p className="text-muted-foreground">Loading…</p>}
        >
          <SignedInAs />
        </Suspense>
        <LogoutButton />
      </section>
    </div>
  );
}

async function SignedInAs() {
  const user = await requireUser();
  return (
    <p className="text-muted-foreground">
      Signed in as{" "}
      <span className="font-medium text-foreground">{user.email}</span>
    </p>
  );
}

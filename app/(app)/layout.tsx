import { Suspense } from "react";

import { AppShell } from "@/components/app-shell";
import { SaveProblemBanner } from "@/components/store-problem";
import { requireUser } from "@/lib/auth";
import { DraftsProvider } from "@/lib/drafts";
import { StoreProvider } from "@/lib/store";

// Every page in this group needs a signed-in user. The proxy redirects early;
// this is the real check. Reading the session reads cookies, which with Cache
// Components must happen inside a <Suspense> boundary.
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AppLoading />}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}

async function SignedIn({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Keyed by user: signing in as someone else starts a fresh store (and
  // fresh drafts of unsaved edits).
  return (
    <StoreProvider key={user.id} userId={user.id}>
      <DraftsProvider>
        <AppShell>{children}</AppShell>
        <SaveProblemBanner />
      </DraftsProvider>
    </StoreProvider>
  );
}

function AppLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">Loading…</p>
    </div>
  );
}

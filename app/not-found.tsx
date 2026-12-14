import Link from "next/link";

import { NotFoundMessage } from "@/components/not-found-message";
import { Wordmark } from "@/components/wordmark";

// Unknown addresses. Public (signed in or not), so it has its own simple
// frame instead of the signed-in app shell.
export default function NotFound() {
  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      <div className="mx-auto flex min-h-svh w-full max-w-xl flex-col px-6 py-6">
        <header className="flex items-center border-b border-foreground/15 pb-4">
          <Link href="/" aria-label="Repbook home">
            <Wordmark />
          </Link>
        </header>
        <main className="flex-1 pb-12 pt-[10vh]">
          <NotFoundMessage />
        </main>
      </div>
    </div>
  );
}

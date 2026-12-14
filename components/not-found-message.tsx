import Link from "next/link";

import { Glow } from "@/components/glow";
import { Button } from "@/components/ui/button";

/**
 * Friendly "not found" with a link home. Used by app/not-found.tsx (unknown
 * addresses) and by detail pages for unknown ids. Server-safe: no client code.
 */
export function NotFoundMessage({
  title = "Nothing here",
  description = "This page doesn't exist, or what was on it has been deleted.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="relative flex flex-col items-start gap-6">
      <Glow />
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
          <span aria-hidden="true" className="mr-2 text-foreground">
            ✱
          </span>
          Not found
        </p>
        <h1 className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">
          {title}
        </h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <Button asChild className="min-w-48">
        <Link href="/">Go home</Link>
      </Button>
    </div>
  );
}

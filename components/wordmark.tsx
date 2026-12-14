import { cn } from "@/lib/utils";

/** Lowercase "repbook." with the full stop in orange. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn("text-xl font-bold lowercase tracking-tight", className)}
    >
      repbook<span className="text-glow-orange">.</span>
    </span>
  );
}

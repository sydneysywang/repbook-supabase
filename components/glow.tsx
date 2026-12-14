import { cn } from "@/lib/utils";

/**
 * Soft page glow behind the title at the top of a page. Decorative only: the
 * parent needs `relative isolate` (and should clip horizontal overflow).
 */
export function Glow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "glow pointer-events-none absolute left-1/2 top-0 -z-10 h-[20rem] w-[44rem] -translate-x-1/2 -translate-y-[30%]",
        className,
      )}
    />
  );
}

/**
 * Big-moment orb behind a short message. `full` fills the screen behind the
 * page (About); `compact` sits centred in its `relative isolate` parent, so
 * buttons below it stay on screen ("Workout saved").
 */
export function GlowOrb({
  size = "full",
  className,
}: {
  size?: "full" | "compact";
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none -z-10 flex items-center justify-center",
        size === "full" ? "fixed inset-0" : "absolute inset-0",
        className,
      )}
    >
      <div
        className={cn(
          "glow-orb aspect-square",
          size === "full" ? "w-[min(110vw,44rem)]" : "w-[min(80vw,22rem)]",
        )}
      />
    </div>
  );
}

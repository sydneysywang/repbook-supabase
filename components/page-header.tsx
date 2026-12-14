import { Glow } from "@/components/glow";

/**
 * Big page title with the page glow behind it, plus an optional muted line.
 * Sits inside the app shell, whose root is `relative isolate` and clips
 * horizontal overflow.
 */
export function PageHeader({
  title,
  description,
}: {
  title: string;
  description?: React.ReactNode;
}) {
  return (
    <div className="relative mb-8 flex flex-col gap-3">
      <Glow />
      <h1 className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">
        {title}
      </h1>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  );
}

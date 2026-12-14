/**
 * Readable empty list: ✱ + a short bold line + one muted helper line,
 * left-aligned, not boxed (DESIGN.md → Shapes, lines, icons).
 */
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  /** Optional action under the text, e.g. a button. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-1 border-t border-foreground/15 pt-6">
      <p className="font-bold">
        <span aria-hidden="true" className="mr-2">
          ✱
        </span>
        {title}
      </p>
      <p className="text-muted-foreground">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

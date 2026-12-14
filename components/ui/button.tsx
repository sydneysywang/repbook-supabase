import * as React from "react";
import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

// Warm glow: square corners (4px), 44px tap targets, thin outlines.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Ink fill, cream text, → arrow (text left, arrow right when wide).
        default:
          "justify-between bg-primary text-primary-foreground hover:bg-primary/85",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-foreground/80 bg-transparent text-foreground hover:bg-foreground/5",
        secondary:
          "border border-border bg-card text-card-foreground hover:bg-accent",
        ghost: "hover:bg-foreground/5",
        link: "text-foreground underline underline-offset-4 hover:decoration-2",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-10 px-3",
        lg: "h-12 px-6 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** The → arrow; shown on primary buttons unless turned off. */
  arrow?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, arrow, children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";
    const showArrow =
      (arrow ?? (variant ?? "default") === "default") && size !== "icon";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        <Slottable>{children}</Slottable>
        {showArrow && <ArrowRight aria-hidden="true" strokeWidth={1.75} />}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

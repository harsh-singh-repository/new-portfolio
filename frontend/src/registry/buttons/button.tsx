import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Button
 *
 * Hover and press states are CSS rather than a motion library, so every button
 * on a page costs nothing extra and `prefers-reduced-motion` neutralizes them
 * automatically.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md",
    "font-medium select-none",
    "transition-[background-color,border-color,color,transform] duration-150",
    "active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-45",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-purple",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: [
          "border border-accent-purple/40 bg-accent-purple/12 text-accent-purple-soft",
          "hover:border-accent-purple/70 hover:bg-accent-purple/20",
        ],
        secondary: [
          "border border-line-default bg-surface-raised text-content-primary",
          "hover:border-line-strong hover:bg-surface-overlay",
        ],
        ghost: [
          "border border-transparent text-content-secondary",
          "hover:border-line-subtle hover:bg-surface-raised hover:text-content-primary",
        ],
        danger: [
          "border border-accent-red/40 bg-accent-red/10 text-accent-red",
          "hover:border-accent-red/70 hover:bg-accent-red/20",
        ],
      },
      size: {
        sm: "h-7 px-2.5 text-xs [&_svg]:size-3.5",
        md: "h-8.5 px-3 text-[0.8125rem] [&_svg]:size-4",
        lg: "h-10 px-4 text-sm [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render as the single child element instead of a <button>. */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      // Default to "button": an un-typed <button> inside a form submits it,
      // which is virtually never what a utility button wants.
      {...(asChild ? {} : { type: type ?? "button" })}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };

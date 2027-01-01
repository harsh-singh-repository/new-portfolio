import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Button.
 *
 * Hover and press states are pure CSS rather than Framer Motion: they need to
 * work on every button on the page without shipping a motion component for
 * each, and the global `prefers-reduced-motion` rule already neutralizes the
 * transition for users who ask for that.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md",
    "font-medium select-none",
    "transition-[background-color,border-color,color,transform,box-shadow] duration-150",
    "active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-45",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        /* Accent action. The border carries the colour; the fill stays dark so
           it reads as a developer UI rather than a marketing CTA. */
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
        link: "text-content-secondary underline-offset-4 hover:text-content-primary hover:underline active:scale-100",
      },
      size: {
        sm: "h-7 px-2.5 text-xs [&_svg]:size-3.5",
        md: "h-8.5 px-3 text-[0.8125rem] [&_svg]:size-4",
        icon: "size-8.5 [&_svg]:size-4",
        "icon-sm": "size-7 [&_svg]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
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

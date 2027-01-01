import type { ComponentProps, ElementType } from "react";

import { cn } from "@/lib/utils";

/**
 * Stack
 *
 * One-dimensional layout: a row or a column with a consistent gap.
 *
 * Spacing lives on the container rather than as margins on the children,
 * which is what stops the classic "last item has a stray margin" problem and
 * means a child can be reordered or removed without touching its styles.
 *
 * `gap` is a token from the spacing scale rather than a free number, so
 * layouts across a codebase stay on the same rhythm. Tailwind needs whole
 * class names at build time, hence the lookup tables instead of
 * interpolation.
 */

const GAPS = {
  none: "gap-0",
  xs: "gap-1",
  sm: "gap-2",
  md: "gap-3",
  lg: "gap-5",
  xl: "gap-8",
} as const;

const ALIGN = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
} as const;

const JUSTIFY = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
} as const;

export interface StackProps extends Omit<ComponentProps<"div">, "ref"> {
  direction?: "row" | "column";
  gap?: keyof typeof GAPS;
  align?: keyof typeof ALIGN;
  justify?: keyof typeof JUSTIFY;
  wrap?: boolean;
  /**
   * Stack vertically below `sm`, regardless of `direction`.
   *
   * A row of controls almost always has to become a column on a phone, and
   * doing it here avoids repeating the same breakpoint in every caller.
   */
  responsive?: boolean;
  /** Render as a different element, e.g. `ul` or `section`. */
  as?: ElementType;
}

export function Stack({
  direction = "column",
  gap = "md",
  align = "stretch",
  justify = "start",
  wrap = false,
  responsive = false,
  as,
  className,
  ...props
}: StackProps) {
  const Comp = as ?? "div";

  return (
    <Comp
      className={cn(
        "flex",
        direction === "row" ? "flex-row" : "flex-col",
        responsive && direction === "row" && "max-sm:flex-col",
        GAPS[gap],
        ALIGN[align],
        JUSTIFY[justify],
        wrap && "flex-wrap",
        className,
      )}
      {...props}
    />
  );
}

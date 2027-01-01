import type { ComponentProps, CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * AutoGrid
 *
 * A responsive grid with no breakpoints.
 *
 * `repeat(auto-fit, minmax(min, 1fr))` lets the grid decide its own column
 * count from the space available, so the layout adapts to its container
 * rather than to the viewport. That matters whenever the same grid appears in
 * a sidebar and in a full-width page — breakpoint-based columns get one of
 * those two wrong.
 *
 * `min(minItemWidth, 100%)` is the part that is easy to miss: without it a
 * minimum wider than the container causes horizontal overflow instead of
 * collapsing to a single column.
 */

const GAPS = {
  none: "gap-0",
  sm: "gap-2",
  md: "gap-3",
  lg: "gap-5",
  xl: "gap-8",
} as const;

export interface AutoGridProps extends Omit<ComponentProps<"div">, "ref"> {
  /** Narrowest a column may be before the grid drops one. Any CSS length. */
  minItemWidth?: string;
  gap?: keyof typeof GAPS;
}

export function AutoGrid({
  minItemWidth = "14rem",
  gap = "md",
  className,
  style,
  ...props
}: AutoGridProps) {
  return (
    <div
      className={cn("grid", GAPS[gap], className)}
      style={
        {
          gridTemplateColumns: `repeat(auto-fit, minmax(min(${minItemWidth}, 100%), 1fr))`,
          ...style,
        } as CSSProperties
      }
      {...props}
    />
  );
}

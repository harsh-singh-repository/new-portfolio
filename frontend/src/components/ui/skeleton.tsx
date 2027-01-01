import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Loading placeholder.
 *
 * Always give it the same dimensions as the content it stands in for —
 * mismatched skeletons are a layout-shift source, not a fix for one.
 */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div aria-hidden className={cn("shimmer rounded-md bg-surface-raised", className)} {...props} />
  );
}

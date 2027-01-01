import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * The single content column.
 *
 * Everything on the site sits inside this width. Keeping one container rather
 * than a per-section assortment is what makes the layout read as deliberate
 * instead of assembled.
 */
export function Container({
  className,
  wide = false,
  ...props
}: ComponentProps<"div"> & { wide?: boolean }) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-5 sm:px-6",
        wide ? "max-w-page-wide" : "max-w-page",
        className,
      )}
      {...props}
    />
  );
}

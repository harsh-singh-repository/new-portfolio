import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Scroll reveal.
 *
 * Implemented with a scroll-driven CSS animation rather than Framer Motion's
 * `whileInView`, for one decisive reason: `whileInView` server-renders
 * `opacity: 0` inline, so until JavaScript hydrates — or forever, if it fails
 * or is disabled — the content is invisible. Here the content is visible by
 * default and the animation is layered on only where `animation-timeline` is
 * supported, so the failure mode is "no animation" rather than "no page".
 *
 * It also costs no client JavaScript at all, which keeps these sections as
 * Server Components.
 *
 * `delay` staggers siblings by shifting the animation range rather than using
 * `animation-delay`, which has no meaning on a scroll-driven timeline.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  /** Stagger in range-percent. Small values (4–8) read best. */
  delay?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("reveal", className)}
      style={delay ? ({ "--reveal-shift": `${delay}%` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}

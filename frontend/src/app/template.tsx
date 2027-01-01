import type { ReactNode } from "react";

/**
 * Page transition.
 *
 * `template.tsx` remounts on every navigation, which restarts the CSS
 * animation below — a short fade with a few pixels of travel. Implemented in
 * CSS rather than with a motion library so it costs no client JavaScript,
 * never delays the content behind an exit animation, and is cancelled
 * automatically for users who prefer reduced motion.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-transition">{children}</div>;
}

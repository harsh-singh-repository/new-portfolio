import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Section header.
 *
 * The site's signature structural motif: an index number, a mono label, a
 * hairline that runs to the edge of the column, and an optional action on the
 * right. It is the only section chrome on the page — no cards wrapping cards,
 * no repeated headings in two sizes.
 */
export function Section({
  id,
  index,
  title,
  action,
  children,
  className,
}: {
  id?: string;
  /** Two-digit index rendered before the title, e.g. "02". */
  index: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={cn("scroll-mt-20", className)}
      aria-labelledby={id && `${id}-label`}
    >
      <header className="flex items-center gap-3">
        <span className="label-mono tabular-nums text-content-faint">{index}</span>
        <h2 id={id && `${id}-label`} className="label-mono text-content-secondary">
          {title}
        </h2>
        <span aria-hidden className="h-px flex-1 bg-line-subtle" />
        {action}
      </header>
      <div className="mt-5">{children}</div>
    </section>
  );
}

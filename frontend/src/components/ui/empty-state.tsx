import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Empty state.
 *
 * Used wherever a collection is genuinely empty. Dashed border rather than
 * solid, so it reads as "nothing here yet" instead of as a card containing
 * something.
 */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-dashed border-line-default bg-surface-raised/40 px-6 py-10 text-center",
        className,
      )}
    >
      <p className="label-mono text-content-secondary">{title}</p>
      <p className="mx-auto mt-2.5 max-w-sm font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

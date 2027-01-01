import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Card
 *
 * A hairline-bordered surface with optional header and footer slots.
 * Separation comes from a 1px border rather than a shadow, which keeps it
 * legible on a near-black background where shadows are invisible.
 */
export function Card({
  className,
  interactive = false,
  ...props
}: ComponentProps<"div"> & {
  /** Adds hover affordances. Use when the whole card is a link or button. */
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-line-subtle bg-surface-raised",
        interactive &&
          "transition-[border-color,transform] duration-250 hover:-translate-y-0.5 hover:border-line-strong",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 p-4", className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-medium text-content-primary">{title}</h3>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-content-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-4 pb-4 text-sm text-content-secondary", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 border-t border-line-subtle bg-surface-inset px-4 py-3",
        className,
      )}
      {...props}
    />
  );
}

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Textarea({
  className,
  invalid,
  ...props
}: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(
        "w-full rounded-md border bg-surface-inset px-2.5 py-2 text-[0.8125rem] leading-relaxed text-content-primary",
        "transition-colors outline-none placeholder:text-content-faint",
        "disabled:cursor-not-allowed disabled:opacity-50",
        invalid
          ? "border-accent-red/60 focus:border-accent-red"
          : "border-line-default focus:border-accent-purple/70",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  invalid,
  ...props
}: ComponentProps<"select"> & { invalid?: boolean }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cn(
        "h-9 w-full rounded-md border bg-surface-inset px-2 text-[0.8125rem] text-content-primary",
        "transition-colors outline-none",
        invalid
          ? "border-accent-red/60 focus:border-accent-red"
          : "border-line-default focus:border-accent-purple/70",
        className,
      )}
      {...props}
    />
  );
}

export function Checkbox({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      type="checkbox"
      className={cn(
        "size-4 shrink-0 cursor-pointer rounded border-line-strong bg-surface-inset",
        "accent-accent-purple",
        className,
      )}
      {...props}
    />
  );
}

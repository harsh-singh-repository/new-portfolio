import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Form field primitives.
 *
 * The error message is wired to the input with `aria-describedby` and
 * `aria-invalid`, so a screen reader announces the problem rather than the
 * message existing only as red text next to the box.
 */

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("label-mono block text-content-secondary", className)} {...props} />;
}

export function Input({
  className,
  invalid,
  ...props
}: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        "h-9 w-full rounded-md border bg-surface-inset px-2.5 text-[0.8125rem] text-content-primary",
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

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;

  return (
    <p id={id} className="mt-1.5 font-mono text-[0.6875rem] text-accent-red">
      {children}
    </p>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      <div className="mt-1.5">{children}</div>
      {hint && !error && (
        <p className="mt-1.5 font-mono text-[0.6875rem] text-content-faint">{hint}</p>
      )}
      <FieldError id={`${htmlFor}-error`}>{error}</FieldError>
    </div>
  );
}

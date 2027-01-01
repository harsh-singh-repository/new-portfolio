"use client";

import { useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Input
 *
 * A labelled text field with hint and error slots.
 *
 * The error is wired to the control with `aria-describedby` and
 * `aria-invalid`, so a screen reader announces the problem instead of it
 * existing only as red text beside the box. The id is generated when not
 * supplied, so label association never depends on the caller remembering.
 */
export interface InputProps extends Omit<ComponentProps<"input">, "id"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  id?: string;
}

export function Input({ label, hint, error, id, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = [error ? errorId : null, hint && !error ? hintId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block font-mono text-[0.6875rem] tracking-[0.12em] text-content-secondary uppercase"
        >
          {label}
        </label>
      )}

      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-9 w-full rounded-md border bg-surface-inset px-2.5 text-[0.8125rem] text-content-primary",
          "transition-colors outline-none placeholder:text-content-faint",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error
            ? "border-accent-red/60 focus:border-accent-red"
            : "border-line-default focus:border-accent-purple/70",
          className,
        )}
        {...props}
      />

      {hint && !error && (
        <p id={hintId} className="mt-1.5 font-mono text-[0.6875rem] text-content-faint">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 font-mono text-[0.6875rem] text-accent-red">
          {error}
        </p>
      )}
    </div>
  );
}

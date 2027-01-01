"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Copy-to-clipboard with confirmation feedback.
 *
 * The icon swap is a crossfade plus a small scale pop rather than a text
 * change, so the button never changes width and the row it sits in cannot
 * shift. The confirmation reverts on a timer that is cleared on unmount.
 */
export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard access can be denied (insecure origin, permissions policy).
      // Failing silently is wrong — leave the button in its idle state so the
      // user can tell nothing was copied.
      return;
    }

    setCopied(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      className={cn(
        "relative flex size-6 shrink-0 items-center justify-center rounded transition-colors duration-150",
        copied
          ? "text-accent-green"
          : "text-content-faint hover:bg-surface-overlay hover:text-content-primary",
        className,
      )}
    >
      <Copy
        aria-hidden
        className={cn(
          "absolute size-3 transition-[opacity,transform] duration-200 ease-out-quint",
          copied ? "scale-50 opacity-0" : "scale-100 opacity-100",
        )}
      />
      <Check
        aria-hidden
        className={cn(
          "absolute size-3 transition-[opacity,transform] duration-200 ease-spring",
          copied ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      />
      {/* Announced to screen readers without affecting layout. */}
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}

import type { AvailabilityStatus } from "@/types/content";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<AvailabilityStatus, { dot: string; text: string }> = {
  AVAILABLE: { dot: "bg-accent-green", text: "text-accent-green" },
  OPEN_TO_OFFERS: { dot: "bg-accent-purple", text: "text-accent-purple-soft" },
  UNAVAILABLE: { dot: "bg-content-faint", text: "text-content-muted" },
};

/**
 * Availability status.
 *
 * The pulse is a CSS animation on a duplicated dot rather than a motion
 * component, so it costs no JavaScript and is silenced automatically by the
 * global reduced-motion rule.
 */
export function AvailabilityIndicator({
  status,
  label,
  className,
}: {
  status: AvailabilityStatus;
  label: string;
  className?: string;
}) {
  const styles = STATUS_STYLES[status];
  const animated = status !== "UNAVAILABLE";

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="relative flex size-1.5 items-center justify-center">
        {animated && (
          <span
            aria-hidden
            className={cn("absolute size-1.5 rounded-full animate-availability-pulse", styles.dot)}
          />
        )}
        <span aria-hidden className={cn("relative size-1.5 rounded-full", styles.dot)} />
      </span>
      <span className={cn("label-mono", styles.text)}>{label}</span>
    </span>
  );
}

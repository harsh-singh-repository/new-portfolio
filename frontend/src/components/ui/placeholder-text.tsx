import { isTodo, TODO } from "@/data/placeholder-content";
import { cn } from "@/lib/utils";

/** Strip the `TODO — ` prefix so the UI shows the instruction, not the marker. */
function stripTodo(value: string): string {
  return value.replace(new RegExp(`^${TODO}\\s*[-—]?\\s*`), "");
}

/**
 * A content value, or a visibly-unfinished placeholder.
 *
 * Two shapes count as "not set": an empty value — the canonical state once a
 * field is editable from the dashboard — and a legacy `TODO` marker from the
 * original seed. Both render the same way.
 *
 * Placeholders are deliberately styled as placeholders — faint, with a dotted
 * underline — rather than dressed up as real content. A field that is
 * obviously blank is a clearer signal than invented filler.
 */
export function PlaceholderText({
  value,
  fallback,
  className,
}: {
  value: string | null | undefined;
  /** Shown when the value is empty, e.g. "add your location". */
  fallback?: string;
  className?: string;
}) {
  const trimmed = value?.trim() ?? "";
  const unset = trimmed.length === 0 || isTodo(trimmed);

  if (!unset) {
    return <span className={className}>{trimmed}</span>;
  }

  const label = isTodo(trimmed) ? stripTodo(trimmed) : (fallback ?? "not set");

  return (
    <span
      className={cn(
        "text-content-faint underline decoration-content-faint/40 decoration-dotted underline-offset-4",
        className,
      )}
      title="Not set yet — editable from the admin dashboard"
    >
      {label}
    </span>
  );
}

/** Whether a content value should be treated as supplied. */
export function hasValue(value: string | null | undefined): boolean {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 && !isTodo(trimmed);
}

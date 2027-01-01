import Image from "next/image";

import { cn } from "@/lib/utils";

/** Initials from a full name, capped at two characters. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Profile image.
 *
 * Until a real image is supplied this renders a monogram tile built from the
 * same dotted texture as the hero background — a deliberate mark rather than a
 * grey avatar silhouette. Fixed dimensions in both cases, so swapping in the
 * real photo causes no layout shift.
 */
export function ProfileAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src: string | null;
  className?: string;
}) {
  const frame = cn(
    "relative size-18 shrink-0 overflow-hidden rounded-lg border border-line-default",
    "ring-1 ring-surface-base",
    className,
  );

  if (src) {
    return (
      <div className={frame}>
        <Image
          src={src}
          alt={name}
          width={72}
          height={72}
          priority
          className="size-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(frame, "bg-surface-raised")}
      role="img"
      aria-label={`${name} — profile image not set`}
      title="Profile image not set — upload one from the admin dashboard"
    >
      <span aria-hidden className="dotted-grid absolute inset-0 opacity-60" />
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center font-mono text-lg font-medium tracking-tight text-content-secondary"
      >
        {initials(name)}
      </span>
    </div>
  );
}

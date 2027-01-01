import { socialIcons } from "@/components/icons";
import type { SocialLink } from "@/types/content";
import { cn } from "@/lib/utils";

/**
 * Social icon row.
 *
 * Links without a URL yet render as inert, dimmed icons rather than being
 * hidden. That keeps the row's shape stable and makes it obvious which
 * profiles still need filling in, instead of silently showing fewer icons.
 */
export function SocialLinks({
  links,
  className,
  size = "md",
}: {
  links: SocialLink[];
  className?: string;
  size?: "sm" | "md";
}) {
  const iconSize = size === "sm" ? "size-3.5" : "size-4";
  const boxSize = size === "sm" ? "size-7" : "size-8";

  return (
    <ul className={cn("flex items-center gap-0.5", className)}>
      {links.map(({ platform, label, url }) => {
        const Icon = socialIcons[platform];
        const base = cn(
          "flex items-center justify-center rounded-md transition-colors duration-150",
          boxSize,
        );

        return (
          <li key={platform}>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={label}
                title={label}
                className={cn(
                  base,
                  "text-content-muted hover:bg-surface-raised hover:text-content-primary",
                )}
              >
                <Icon className={iconSize} />
              </a>
            ) : (
              <span
                aria-label={`${label} — not set`}
                title={`${label} — add this URL from the admin dashboard`}
                className={cn(base, "cursor-default text-content-faint/60")}
              >
                <Icon className={iconSize} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

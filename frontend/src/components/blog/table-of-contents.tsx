import type { TocEntry } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/**
 * Table of contents.
 *
 * Plain anchors, no scroll-spy. Highlighting the current section needs an
 * IntersectionObserver and a client component, and on articles this length it
 * buys very little — the links already work, and work without JavaScript.
 */
export function TableOfContents({ entries }: { entries: TocEntry[] }) {
  // Two headings is a list, not a map worth showing.
  if (entries.length < 3) return null;

  return (
    <nav
      aria-labelledby="toc-heading"
      className="mb-8 rounded-lg border border-line-subtle bg-surface-raised p-4"
    >
      <p id="toc-heading" className="label-mono text-content-faint">
        Contents
      </p>
      <ol className="mt-3 flex flex-col gap-1.5">
        {entries.map((entry) => (
          <li key={entry.id} className={cn(entry.depth === 3 && "pl-4")}>
            <a
              href={`#${entry.id}`}
              className="text-[0.8125rem] leading-snug text-content-muted transition-colors hover:text-content-primary"
            >
              {entry.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

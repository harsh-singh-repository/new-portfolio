import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level fallback for the public pages.
 *
 * Every public page is server-rendered from an API in another region, so
 * without a boundary here the browser gets no bytes at all until the slowest
 * read resolves — a blank tab for the whole of that wait. This gives the
 * navigation an immediate frame to paint into instead.
 *
 * Deliberately generic: the public pages all open with a header block and then
 * a stack of cards, so one shared shape fits them without pretending to know
 * each page's exact content.
 */
export default function SiteLoading() {
  return (
    <Container>
      {/* Page header — eyebrow, title, description. */}
      <div className="pt-14 pb-10">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="mt-4 h-9 w-64" />
        <Skeleton className="mt-4 h-4 w-full max-w-md" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-40" />
        ))}
      </div>
    </Container>
  );
}

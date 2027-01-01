import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ComponentSearch } from "@/components/components/component-search";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Reveal } from "@/components/motion/reveal";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CATEGORY_LABELS,
  fetchAllComponentsOnServer,
  fetchComponentCategoriesOnServer,
} from "@/lib/api/components";
import { isRegistryRef } from "@/registry";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Components",
  description:
    "A library of reusable React components with live previews, source and installation instructions.",
};

export default async function ComponentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q : "";
  const category = typeof params.category === "string" ? params.category : undefined;

  // All pages: the library is browsed as one list with no pagination UI.
  const [components, categories] = await Promise.all([
    fetchAllComponentsOnServer({ search: search || undefined, category }),
    fetchComponentCategoriesOnServer(),
  ]);

  function categoryHref(next?: string) {
    const query = new URLSearchParams();
    if (search) query.set("q", search);
    if (next) query.set("category", next);
    return `/components${query.size ? `?${query.toString()}` : ""}`;
  }

  return (
    <Container>
      <PageHeader
        eyebrow="Library"
        title="Components"
        description="Reusable React components I build and use. Every implementation is version-controlled in the frontend registry; only its metadata is managed from the dashboard."
      />

      <div className="mb-6">
        <ComponentSearch initial={search} />
      </div>

      {categories.length > 0 && (
        <nav aria-label="Filter by category" className="mb-8 flex flex-wrap items-center gap-1.5">
          <Link
            href={categoryHref()}
            className={cn(
              "label-mono rounded border px-2 py-1 transition-colors",
              category
                ? "border-line-subtle text-content-muted hover:border-line-strong hover:text-content-primary"
                : "border-accent-purple/40 bg-accent-purple/10 text-accent-purple-soft",
            )}
          >
            All
          </Link>
          {categories.map((entry) => (
            <Link
              key={entry.category}
              href={categoryHref(entry.category)}
              aria-current={category === entry.category ? "page" : undefined}
              className={cn(
                "label-mono rounded border px-2 py-1 transition-colors",
                category === entry.category
                  ? "border-accent-purple/40 bg-accent-purple/10 text-accent-purple-soft"
                  : "border-line-subtle text-content-muted hover:border-line-strong hover:text-content-primary",
              )}
            >
              {CATEGORY_LABELS[entry.category]}
              <span className="ml-1.5 text-content-faint">{entry.count}</span>
            </Link>
          ))}
        </nav>
      )}

      {components.length === 0 ? (
        <EmptyState
          title={search || category ? "Nothing matches" : "No components published yet"}
          description={
            search || category
              ? "Try a different search term or category."
              : "Components published from the admin dashboard will appear here."
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {components.map((component, index) => {
            // Metadata can be published before the implementation exists.
            // Saying so is better than a card that leads to a broken preview.
            const available = isRegistryRef(component.registryRef);

            return (
              <li key={component.id}>
                <Reveal delay={index * 4} className="h-full">
                  <Link
                    href={`/components/${component.slug}`}
                    className="group flex h-full flex-col rounded-lg border border-line-subtle bg-surface-raised p-4 transition-[border-color,transform] duration-250 hover:-translate-y-0.5 hover:border-line-strong"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <h2 className="text-sm font-medium text-content-primary">
                          {component.name}
                        </h2>
                        <span className="label-mono text-content-faint">
                          {CATEGORY_LABELS[component.category]}
                        </span>
                      </div>
                      <ArrowUpRight
                        aria-hidden
                        className="size-3.5 shrink-0 text-content-faint transition-transform duration-200 ease-out-quint group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-content-secondary"
                      />
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-content-muted">
                      {component.description}
                    </p>

                    <p className="mt-auto pt-3 font-mono text-[0.6875rem] text-content-faint">
                      {available ? (
                        component.dependencies.length > 0 ? (
                          `${component.dependencies.length} dependenc${component.dependencies.length === 1 ? "y" : "ies"}`
                        ) : (
                          "No dependencies"
                        )
                      ) : (
                        <span className="text-accent-red">Implementation not registered</span>
                      )}
                    </p>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      )}
    </Container>
  );
}

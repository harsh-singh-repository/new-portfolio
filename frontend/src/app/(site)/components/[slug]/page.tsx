import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeBlock, CommandBlock } from "@/components/components/code-block";
import { ComponentPreview } from "@/components/components/component-preview";
import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { Reveal } from "@/components/motion/reveal";
import {
  CATEGORY_LABELS,
  fetchComponentBySlugOnServer,
  fetchRelatedComponentsOnServer,
} from "@/lib/api/components";
import { parsePreviewConfig } from "@/lib/preview-config";
import { resolveRegistryEntry } from "@/registry";
import { readRegistrySource } from "@/registry/source";
import { siteConfig } from "@/lib/site-config";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const component = await fetchComponentBySlugOnServer(slug);

  if (!component) {
    return { title: "Component not found", robots: { index: false, follow: false } };
  }

  return {
    title: component.name,
    description: component.description,
    alternates: { canonical: `${siteConfig.url}/components/${component.slug}` },
    openGraph: {
      type: "article",
      title: `${component.name} — Components`,
      description: component.description,
    },
  };
}

export default async function ComponentDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const component = await fetchComponentBySlugOnServer(slug);

  // Unpublished and missing are indistinguishable by design.
  if (!component) notFound();

  const [related, source] = await Promise.all([
    fetchRelatedComponentsOnServer(slug),
    readRegistrySource(component.registryRef),
  ]);

  const entry = resolveRegistryEntry(component.registryRef);
  const previewConfig = parsePreviewConfig(component.previewConfig);

  // Prefer the registry's own dependency list: it sits next to the import
  // statements and cannot drift the way a hand-maintained metadata field can.
  const dependencies = entry?.dependencies ?? component.dependencies;

  const installCommand =
    component.installCommand ??
    (dependencies.length > 0 ? `npm install ${dependencies.join(" ")}` : null);

  return (
    <Container className="pb-4">
      <Link
        href="/components"
        className="label-mono group mt-10 inline-flex items-center gap-1.5 text-content-muted transition-colors hover:text-content-primary"
      >
        <ArrowLeft
          aria-hidden
          className="size-3 transition-transform duration-200 ease-out-quint group-hover:-translate-x-0.5"
        />
        All components
      </Link>

      <Reveal>
        <header className="mt-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-content-primary">
              {component.name}
            </h1>
            <span className="label-mono text-content-faint">
              {CATEGORY_LABELS[component.category]}
            </span>
          </div>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-content-secondary">
            {component.description}
          </p>
        </header>
      </Reveal>

      <div className="mt-8 flex flex-col gap-10">
        {/*
          `lift`, not the default blur: this section mounts arbitrary registry
          components, and some of them (the modal) position themselves
          `fixed`. A `filter` on an ancestor would make this wrapper their
          containing block and strand them mid-page.
        */}
        <Reveal variant="lift">
          <Section id="preview" index="01" title="Preview">
            <ComponentPreview
              registryRef={component.registryRef}
              config={previewConfig}
              name={component.name}
            />
            {previewConfig.controls.length === 0 && entry && (
              <p className="mt-2 font-mono text-[0.6875rem] text-content-faint">
                No preview controls are configured for this component.
              </p>
            )}
          </Section>
        </Reveal>

        <Reveal>
          <Section id="installation" index="02" title="Installation">
            {installCommand ? (
              <div className="flex flex-col gap-3">
                <CommandBlock command={installCommand} />
                <p className="font-mono text-[0.6875rem] leading-relaxed text-content-muted">
                  Then copy the source below into your project. These components are meant to be
                  owned, not imported from a package — once it is in your repository you can change
                  anything.
                </p>
              </div>
            ) : (
              <p className="rounded-lg border border-line-subtle bg-surface-raised px-4 py-3 font-mono text-[0.6875rem] text-content-muted">
                No extra packages needed. Copy the source below.
              </p>
            )}
          </Section>
        </Reveal>

        <Reveal>
          <Section id="dependencies" index="03" title="Dependencies">
            {dependencies.length === 0 ? (
              <p className="rounded-lg border border-line-subtle bg-surface-raised px-4 py-3 font-mono text-[0.6875rem] text-content-muted">
                None beyond React and Tailwind.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {dependencies.map((dependency) => (
                  <li
                    key={dependency}
                    className="rounded border border-line-subtle bg-surface-raised px-2 py-1 font-mono text-[0.6875rem] text-content-secondary"
                  >
                    {dependency}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </Reveal>

        {component.usageExample && (
          <Reveal>
            <Section id="usage" index="04" title="Usage">
              <CodeBlock code={component.usageExample} lang="tsx" label="usage.tsx" />
            </Section>
          </Reveal>
        )}

        <Reveal>
          <Section id="source" index={component.usageExample ? "05" : "04"} title="Source">
            {source ? (
              <CodeBlock
                code={source}
                lang="tsx"
                label={entry?.sourcePath.split("/").pop() ?? "component.tsx"}
                maxHeight="34rem"
              />
            ) : (
              <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
                Source is unavailable for this component.
              </p>
            )}
          </Section>
        </Reveal>

        {related.length > 0 && (
          <Reveal>
            <Section id="related" index="—" title="Related">
              <ul className="grid gap-3 sm:grid-cols-2">
                {related.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/components/${item.slug}`}
                      className="group flex items-start justify-between gap-2 rounded-lg border border-line-subtle bg-surface-raised p-3 transition-colors hover:border-line-strong"
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-content-primary">
                          {item.name}
                        </span>
                        <p className="mt-1 text-xs leading-relaxed text-content-muted">
                          {item.description}
                        </p>
                      </div>
                      <ArrowUpRight
                        aria-hidden
                        className="size-3.5 shrink-0 text-content-faint transition-colors group-hover:text-content-secondary"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          </Reveal>
        )}
      </div>
    </Container>
  );
}

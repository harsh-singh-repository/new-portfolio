import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  ButtonPreview,
  CardPreview,
  InputPreview,
  ModalPreview,
  TablePreview,
  TabsPreview,
} from "@/components/home/component-previews";
import { Reveal } from "@/components/motion/reveal";
import { placeholderComponents } from "@/data/placeholder-content";

/** Maps a component slug to its homepage demo. */
const PREVIEWS: Record<string, ReactNode> = {
  button: <ButtonPreview />,
  card: <CardPreview />,
  input: <InputPreview />,
  modal: <ModalPreview />,
  tabs: <TabsPreview />,
  table: <TablePreview />,
};

export function ComponentsPreview() {
  const components = placeholderComponents.filter((component) => component.slug in PREVIEWS);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {components.map((component, index) => (
        <Reveal key={component.id} delay={index * 4}>
          {/* The tile is not itself a link: the previews are interactive, and
              nesting buttons and inputs inside an anchor is both invalid and
              hostile to keyboard users. The name in the footer is the link. */}
          <div className="group h-full overflow-hidden rounded-lg border border-line-subtle bg-surface-raised transition-colors duration-250 hover:border-line-default">
            <div className="flex h-22 items-center justify-center px-3">
              {PREVIEWS[component.slug]}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-line-subtle px-3 py-2">
              {/* Anchors into the component index. Dedicated
                  /components/[slug] pages are built in Phase 7. */}
              <Link
                href={`/components#${component.slug}`}
                className="label-mono text-content-secondary transition-colors hover:text-content-primary"
              >
                {component.name}
              </Link>
              <ArrowUpRight
                aria-hidden
                className="size-3 text-content-faint transition-colors group-hover:text-content-secondary"
              />
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

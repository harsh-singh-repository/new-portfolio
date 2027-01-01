import type { ReactNode } from "react";

import { Reveal } from "@/components/motion/reveal";

/**
 * Heading block for sub-pages.
 *
 * Mirrors the hero's left-aligned rhythm so inner pages feel like the same
 * document rather than separate templates.
 *
 * The reveal lives here rather than at each call site so every index page
 * opens the same way. On a tall viewport the header is already fully in view
 * at load, which puts it past its `entry` range — the `both` fill then holds
 * the finished state, so it renders sharp instead of flashing.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Reveal>
      <header className="flex items-start justify-between gap-6 pt-12 pb-8">
        <div className="min-w-0">
          <p className="label-mono text-content-faint">{eyebrow}</p>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-content-primary">
            {title}
          </h1>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-content-secondary">
            {description}
          </p>
        </div>
        {action}
      </header>
    </Reveal>
  );
}

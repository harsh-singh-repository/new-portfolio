import type { CSSProperties } from "react";

import { techIcons } from "@/components/icons";
import { techStack } from "@/data/placeholder-content";

/**
 * Technology stack.
 *
 * Monochrome at rest so the row reads as a single unit; each tile reveals its
 * brand colour and name on hover. Entirely CSS — no JavaScript, no tooltip
 * library, and nothing focusable, since none of these tiles are interactive.
 * The name is also present as screen-reader text, so the information is not
 * hover-only.
 */
export function TechStack() {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {techStack.map(({ key, name }) => {
        const { Icon, color } = techIcons[key];

        return (
          <li key={key} className="group relative">
            <div
              className="flex size-9 items-center justify-center rounded-md border border-line-subtle bg-surface-raised transition-colors duration-200 group-hover:border-line-strong group-hover:bg-surface-overlay"
              style={{ "--tech-color": color } as CSSProperties}
            >
              <Icon
                aria-hidden
                className="size-4.5 text-content-secondary transition-colors duration-200 group-hover:text-(--tech-color)"
              />
              <span className="sr-only">{name}</span>
            </div>

            {/* Hover label. `pointer-events-none` keeps it from interrupting
                the hover it depends on. */}
            <span
              aria-hidden
              className="label-mono pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 translate-y-1 rounded border border-line-default bg-surface-overlay px-1.5 py-1 whitespace-nowrap text-content-secondary opacity-0 transition-[opacity,transform] duration-200 ease-out-quint group-hover:translate-y-0 group-hover:opacity-100"
            >
              {name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Tabs
 *
 * The active indicator uses a shared `layoutId`, so it slides between tabs
 * rather than cross-fading. Under `prefers-reduced-motion` it becomes a plain
 * element that simply appears — the motion is skipped entirely instead of
 * being run quickly.
 *
 * Arrow-key navigation follows the WAI-ARIA tabs pattern: only the active tab
 * is in the tab order, and arrows move between them.
 */
export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  defaultValue?: string;
  className?: string;
}

export function Tabs({ items, defaultValue, className }: TabsProps) {
  const groupId = useId();
  const [active, setActive] = useState(defaultValue ?? items[0]?.value ?? "");
  const prefersReducedMotion = useReducedMotion();

  const activeIndex = items.findIndex((item) => item.value === active);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();

    const delta = event.key === "ArrowRight" ? 1 : -1;
    // Wraps at both ends, which is what the ARIA pattern expects.
    const next = (activeIndex + delta + items.length) % items.length;
    const target = items[next];
    if (target) setActive(target.value);
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        onKeyDown={onKeyDown}
        className="flex gap-0.5 rounded-md border border-line-default bg-surface-inset p-0.5"
      >
        {items.map((item) => {
          const selected = item.value === active;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              id={`${groupId}-tab-${item.value}`}
              aria-selected={selected}
              aria-controls={`${groupId}-panel-${item.value}`}
              // Roving tabindex: one stop for the whole group.
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(item.value)}
              className={cn(
                "relative rounded px-2.5 py-1 text-[0.8125rem] font-medium transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-purple",
                selected
                  ? "text-content-primary"
                  : "text-content-muted hover:text-content-secondary",
              )}
            >
              {selected &&
                (prefersReducedMotion ? (
                  <span aria-hidden className="absolute inset-0 rounded bg-surface-raised" />
                ) : (
                  <motion.span
                    aria-hidden
                    layoutId={`${groupId}-indicator`}
                    className="absolute inset-0 rounded bg-surface-raised"
                    transition={{ type: "spring", stiffness: 480, damping: 36 }}
                  />
                ))}
              <span className="relative">{item.label}</span>
            </button>
          );
        })}
      </div>

      {items.map((item) => (
        <div
          key={item.value}
          role="tabpanel"
          id={`${groupId}-panel-${item.value}`}
          aria-labelledby={`${groupId}-tab-${item.value}`}
          hidden={item.value !== active}
          className="mt-3 text-sm text-content-secondary"
        >
          {item.value === active && item.content}
        </div>
      ))}
    </div>
  );
}

"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Live previews for the homepage component section.
 *
 * These are real, interactive components rather than screenshots — the point
 * of the section is to demonstrate UI engineering, and a static image
 * demonstrates nothing. Each is deliberately self-contained and sized for a
 * compact tile; the full documented versions live in the registry (Phase 7).
 */

export function ButtonPreview() {
  const [pressed, setPressed] = useState(false);

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setPressed((value) => !value)}
        className={cn(
          "inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[0.6875rem] font-medium transition-all duration-150 active:scale-95",
          pressed
            ? "border-accent-green/40 bg-accent-green/12 text-accent-green"
            : "border-accent-purple/40 bg-accent-purple/12 text-accent-purple-soft hover:border-accent-purple/70 hover:bg-accent-purple/20",
        )}
      >
        {pressed && <Check className="size-3" />}
        {pressed ? "Done" : "Primary"}
      </button>
      <button
        type="button"
        className="h-6.5 rounded-md border border-line-default bg-surface-overlay px-2 text-[0.6875rem] font-medium text-content-secondary transition-all duration-150 hover:border-line-strong hover:text-content-primary active:scale-95"
      >
        Ghost
      </button>
    </div>
  );
}

export function CardPreview() {
  return (
    <div className="w-full max-w-[150px] rounded-md border border-line-default bg-surface-overlay p-2.5 transition-colors hover:border-line-strong">
      <div className="h-1.5 w-8 rounded-full bg-accent-purple/60" />
      <div className="mt-2 h-1.5 w-full rounded-full bg-line-strong" />
      <div className="mt-1.5 h-1.5 w-2/3 rounded-full bg-line-default" />
    </div>
  );
}

export function InputPreview() {
  const id = useId();
  const [value, setValue] = useState("");
  const invalid = value.length > 0 && !value.includes("@");

  return (
    <div className="w-full max-w-[170px]">
      <label htmlFor={id} className="label-mono text-content-faint">
        Email
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="you@example.com"
        className={cn(
          "mt-1 h-7 w-full rounded-md border bg-surface-overlay px-2 text-[0.6875rem] text-content-primary transition-colors outline-none placeholder:text-content-faint",
          invalid
            ? "border-accent-red/60 focus:border-accent-red"
            : "border-line-default focus:border-accent-purple/70",
        )}
      />
      {invalid && <p className="mt-1 font-mono text-[0.625rem] text-accent-red">Needs an @</p>}
    </div>
  );
}

export function ModalPreview() {
  const [open, setOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative flex size-full items-center justify-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-6.5 rounded-md border border-line-default bg-surface-overlay px-2 text-[0.6875rem] font-medium text-content-secondary transition-all duration-150 hover:border-line-strong hover:text-content-primary active:scale-95"
      >
        Open dialog
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center rounded-md bg-surface-base/80 backdrop-blur-[2px]"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <motion.div
              className="w-[85%] rounded-md border border-line-strong bg-surface-overlay p-2.5 shadow-lg"
              initial={prefersReducedMotion ? false : { scale: 0.94, y: 4 }}
              animate={{ scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.94, y: 4, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[0.6875rem] font-medium text-content-primary">Confirm</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close dialog"
                  className="text-content-muted transition-colors hover:text-content-primary"
                >
                  <X className="size-3" />
                </button>
              </div>
              <p className="mt-1 font-mono text-[0.625rem] text-content-muted">
                This runs in the tile.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const TABS = ["Code", "Preview", "Docs"] as const;

export function TabsPreview() {
  const [active, setActive] = useState<string>(TABS[0]);
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label="Preview tabs"
      className="flex gap-0.5 rounded-md border border-line-default bg-surface-overlay p-0.5"
    >
      {TABS.map((tab) => {
        const selected = tab === active;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => setActive(tab)}
            className={cn(
              "relative rounded px-2 py-1 text-[0.6875rem] font-medium transition-colors",
              selected ? "text-content-primary" : "text-content-muted hover:text-content-secondary",
            )}
          >
            {selected &&
              (prefersReducedMotion ? (
                <span aria-hidden className="absolute inset-0 rounded bg-surface-base" />
              ) : (
                <motion.span
                  aria-hidden
                  layoutId="tabs-preview-indicator"
                  className="absolute inset-0 rounded bg-surface-base"
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                />
              ))}
            <span className="relative">{tab}</span>
          </button>
        );
      })}
    </div>
  );
}

const ROWS = [
  { name: "api.ts", size: "4.2 kB" },
  { name: "utils.ts", size: "1.1 kB" },
  { name: "env.ts", size: "2.8 kB" },
];

export function TablePreview() {
  return (
    <table className="w-full max-w-[170px] font-mono text-[0.625rem]">
      <thead>
        <tr className="border-b border-line-default text-content-faint">
          <th scope="col" className="pb-1 text-left font-normal">
            File
          </th>
          <th scope="col" className="pb-1 text-right font-normal">
            Size
          </th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr
            key={row.name}
            className="border-b border-line-subtle text-content-muted transition-colors last:border-0 hover:text-content-primary"
          >
            <td className="py-1">{row.name}</td>
            <td className="py-1 text-right tabular-nums">{row.size}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

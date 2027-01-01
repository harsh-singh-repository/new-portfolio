import type { ComponentType } from "react";

import { Reveal } from "@/registry/animations/reveal";
import { Button } from "@/registry/buttons/button";
import { Card } from "@/registry/cards/card";
import { Modal } from "@/registry/dialogs/modal";
import { Input } from "@/registry/inputs/input";
import { AutoGrid } from "@/registry/layouts/grid";
import { Stack } from "@/registry/layouts/stack";
import { Tabs } from "@/registry/navigation/tabs";
import { Table } from "@/registry/tables/table";

/**
 * The component registry — and the security boundary of this feature.
 *
 * The database stores a `registryRef` string. It is NEVER used to import,
 * evaluate or construct anything. It is only ever looked up in the literal
 * map below, whose every value is a statically imported component in this
 * repository.
 *
 * Concretely, that means a compromised database row cannot introduce
 * executable code into the site. The worst it can do is name a key that does
 * not exist, which resolves to `null` and renders an "implementation not
 * found" notice.
 *
 * This is deliberately not a dynamic `import(ref)`. That would turn an
 * attacker-controlled string into a module path, which is the whole class of
 * problem this design exists to avoid.
 *
 * Adding a component is a normal development commit: write the
 * implementation, add it here, then publish its metadata from the dashboard.
 */

export interface RegistryEntry {
  /** Stable key stored in the database. */
  ref: string;
  /** The implementation. */
  // Preview props are validated data, not typed per-component, so this is
  // intentionally loose at the boundary.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: ComponentType<any>;
  /**
   * Path to the source file, relative to the frontend root.
   *
   * Derived from this map rather than from the ref, so no request value ever
   * reaches the filesystem. Used to show and copy the real source, which
   * cannot then drift from the implementation the preview renders.
   */
  sourcePath: string;
  /** Packages a consumer must install, beyond React and Tailwind. */
  dependencies: string[];
  /** Other registry files this one imports. */
  internalImports?: string[];
}

const ENTRIES: RegistryEntry[] = [
  {
    ref: "buttons/button",
    Component: Button,
    sourcePath: "src/registry/buttons/button.tsx",
    dependencies: ["class-variance-authority", "@radix-ui/react-slot", "clsx", "tailwind-merge"],
  },
  {
    ref: "cards/card",
    Component: Card,
    sourcePath: "src/registry/cards/card.tsx",
    dependencies: ["clsx", "tailwind-merge"],
  },
  {
    ref: "inputs/input",
    Component: Input,
    sourcePath: "src/registry/inputs/input.tsx",
    dependencies: ["clsx", "tailwind-merge"],
  },
  {
    ref: "dialogs/modal",
    Component: Modal,
    sourcePath: "src/registry/dialogs/modal.tsx",
    dependencies: ["@radix-ui/react-dialog", "lucide-react", "clsx", "tailwind-merge"],
  },
  {
    ref: "navigation/tabs",
    Component: Tabs,
    sourcePath: "src/registry/navigation/tabs.tsx",
    dependencies: ["framer-motion", "clsx", "tailwind-merge"],
  },
  {
    ref: "tables/table",
    Component: Table,
    sourcePath: "src/registry/tables/table.tsx",
    dependencies: ["lucide-react", "clsx", "tailwind-merge"],
  },
  {
    ref: "layouts/stack",
    Component: Stack,
    sourcePath: "src/registry/layouts/stack.tsx",
    dependencies: ["clsx", "tailwind-merge"],
  },
  {
    ref: "layouts/grid",
    Component: AutoGrid,
    sourcePath: "src/registry/layouts/grid.tsx",
    dependencies: ["clsx", "tailwind-merge"],
  },
  {
    ref: "animations/reveal",
    Component: Reveal,
    // No runtime dependency at all: the animation is CSS, which is the point
    // of the component.
    sourcePath: "src/registry/animations/reveal.tsx",
    dependencies: ["clsx", "tailwind-merge"],
  },
];

/** Frozen so a later import cannot mutate the allowlist at runtime. */
const REGISTRY: ReadonlyMap<string, RegistryEntry> = new Map(
  ENTRIES.map((entry) => [entry.ref, entry]),
);

/** Resolve a stored reference, or null when it names nothing we ship. */
export function resolveRegistryEntry(ref: string): RegistryEntry | null {
  return REGISTRY.get(ref) ?? null;
}

/** Every valid reference. Used by the dashboard to offer a picker. */
export function listRegistryRefs(): string[] {
  return ENTRIES.map((entry) => entry.ref);
}

export function isRegistryRef(ref: string): boolean {
  return REGISTRY.has(ref);
}

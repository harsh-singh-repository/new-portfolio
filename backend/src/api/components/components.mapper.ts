import type { Component } from "@/generated/prisma/client";

/**
 * Component metadata DTOs.
 *
 * Note what is absent: any form of source code or markup. `registryRef` is an
 * opaque key the frontend resolves against a static allowlist of
 * version-controlled modules, so a compromised database row cannot introduce
 * executable content into the site.
 */

export interface ComponentSummaryDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Component["category"];
  registryRef: string;
  dependencies: string[];
  featured: boolean;
  position: number;
}

export interface ComponentDetailDto extends ComponentSummaryDto {
  installCommand: string | null;
  usageExample: string | null;
  /** Declarative preview controls. Data only — never executed. */
  previewConfig: unknown;
  updatedAt: string;
}

/**
 * Exactly the columns a summary reads. Excludes `usageExample` and the
 * `previewConfig` JSON blob, which only the detail endpoint returns.
 */
export type ComponentSummaryRow = Pick<
  Component,
  | "id"
  | "slug"
  | "name"
  | "description"
  | "category"
  | "registryRef"
  | "dependencies"
  | "featured"
  | "position"
>;

export function toComponentSummaryDto(component: ComponentSummaryRow): ComponentSummaryDto {
  return {
    id: component.id,
    slug: component.slug,
    name: component.name,
    description: component.description,
    category: component.category,
    registryRef: component.registryRef,
    dependencies: component.dependencies,
    featured: component.featured,
    position: component.position,
  };
}

export function toComponentDetailDto(component: Component): ComponentDetailDto {
  return {
    ...toComponentSummaryDto(component),
    installCommand: component.installCommand,
    usageExample: component.usageExample,
    previewConfig: component.previewConfig ?? null,
    updatedAt: component.updatedAt.toISOString(),
  };
}

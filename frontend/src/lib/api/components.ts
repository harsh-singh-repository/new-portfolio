import { fetchAllPages, MAX_PAGE_SIZE } from "@/lib/api/paginate";
import { serverFetchOptional } from "@/lib/server-api";
import type { ComponentCategory, ComponentSummary } from "@/types/content";

/** Public component library reads. Only published entries are returned. */

export interface ComponentDetail extends ComponentSummary {
  installCommand: string | null;
  usageExample: string | null;
  /** Declarative preview controls. Validated before use, never executed. */
  previewConfig: unknown;
  updatedAt: string;
}

export interface CategoryCount {
  category: ComponentCategory;
  count: number;
}

export interface ComponentListParams {
  category?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchComponentsOnServer(
  params?: ComponentListParams,
): Promise<ComponentSummary[]> {
  const query = new URLSearchParams();
  if (params?.category) query.set("category", params.category);
  if (params?.search) query.set("search", params.search);
  query.set("page", String(params?.page ?? 1));
  query.set("pageSize", String(params?.pageSize ?? MAX_PAGE_SIZE));

  return (
    (await serverFetchOptional<ComponentSummary[]>(`/components?${query.toString()}`, {
      noStore: true,
    })) ?? []
  );
}

/**
 * Every published component across all pages.
 *
 * The library ships nine today, comfortably inside one page — but the listing
 * page has no pagination UI, so relying on that would make the tenth through
 * fiftieth silently invisible the day someone publishes them.
 */
export function fetchAllComponentsOnServer(
  params?: ComponentListParams,
): Promise<ComponentSummary[]> {
  return fetchAllPages((page, pageSize) => fetchComponentsOnServer({ ...params, page, pageSize }));
}

export function fetchComponentBySlugOnServer(slug: string): Promise<ComponentDetail | null> {
  return serverFetchOptional<ComponentDetail>(`/components/${slug}`, { noStore: true });
}

export async function fetchRelatedComponentsOnServer(slug: string): Promise<ComponentSummary[]> {
  return (
    (await serverFetchOptional<ComponentSummary[]>(`/components/${slug}/related`, {
      noStore: true,
    })) ?? []
  );
}

export async function fetchComponentCategoriesOnServer(): Promise<CategoryCount[]> {
  return (
    (await serverFetchOptional<CategoryCount[]>("/components/categories", {
      noStore: true,
    })) ?? []
  );
}

export const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  BUTTONS: "Buttons",
  CARDS: "Cards",
  INPUTS: "Inputs",
  NAVIGATION: "Navigation",
  DIALOGS: "Dialogs",
  TABLES: "Tables",
  LAYOUT: "Layout",
  ANIMATIONS: "Animations",
  OTHER: "Other",
};

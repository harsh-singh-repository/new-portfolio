import {
  toComponentDetailDto,
  toComponentSummaryDto,
  type ComponentDetailDto,
  type ComponentSummaryDto,
} from "@/api/components/components.mapper";
import type { ListComponentsQuery } from "@/api/components/components.schema";
import { toPrismaRange } from "@/api/shared/pagination";
import type { ComponentCategory, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { buildPaginationMeta, type PaginationMeta } from "@/utils/api-response";

function publishedWhere(query?: ListComponentsQuery): Prisma.ComponentWhereInput {
  const where: Prisma.ComponentWhereInput = { status: "PUBLISHED" };

  if (query?.category) {
    where.category = query.category as ComponentCategory;
  }

  if (query?.featured !== undefined) {
    where.featured = query.featured;
  }

  if (query?.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
    ];
  }

  return where;
}

/** Columns a summary needs. `usageExample` and `previewConfig` are excluded. */
const SUMMARY_SELECT = {
  id: true,
  slug: true,
  name: true,
  description: true,
  category: true,
  registryRef: true,
  dependencies: true,
  featured: true,
  position: true,
} satisfies Prisma.ComponentSelect;

export async function listPublishedComponents(
  query: ListComponentsQuery,
): Promise<{ items: ComponentSummaryDto[]; meta: PaginationMeta }> {
  const where = publishedWhere(query);
  const { skip, take } = toPrismaRange(query);

  const [rows, total] = await prisma.$transaction([
    prisma.component.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: [{ category: "asc" }, { position: "asc" }, { name: "asc" }],
      skip,
      take,
    }),
    prisma.component.count({ where }),
  ]);

  return {
    items: rows.map(toComponentSummaryDto),
    meta: buildPaginationMeta({ page: query.page, pageSize: query.pageSize, total }),
  };
}

export async function getPublishedComponentBySlug(slug: string): Promise<ComponentDetailDto> {
  const component = await prisma.component.findFirst({
    where: { slug, status: "PUBLISHED" },
  });

  if (!component) {
    throw ApiError.notFound(`No published component exists at "${slug}".`);
  }

  return toComponentDetailDto(component);
}

/** Other published components in the same category. */
export async function getRelatedComponents(
  slug: string,
  limit = 4,
): Promise<ComponentSummaryDto[]> {
  const component = await prisma.component.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: { id: true, category: true },
  });

  if (!component) {
    throw ApiError.notFound(`No published component exists at "${slug}".`);
  }

  const rows = await prisma.component.findMany({
    where: {
      status: "PUBLISHED",
      category: component.category,
      id: { not: component.id },
    },
    select: SUMMARY_SELECT,
    orderBy: [{ position: "asc" }, { name: "asc" }],
    take: limit,
  });

  return rows.map(toComponentSummaryDto);
}

/** Categories that actually contain published components, with counts. */
export async function listComponentCategories(): Promise<
  Array<{ category: ComponentCategory; count: number }>
> {
  const grouped = await prisma.component.groupBy({
    by: ["category"],
    where: { status: "PUBLISHED" },
    _count: { _all: true },
    orderBy: { category: "asc" },
  });

  return grouped.map((row) => ({ category: row.category, count: row._count._all }));
}

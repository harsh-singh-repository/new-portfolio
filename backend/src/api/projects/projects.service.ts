import {
  toProjectDetailDto,
  toProjectSummaryDto,
  type ProjectDetailDto,
  type ProjectSummaryDto,
} from "@/api/projects/projects.mapper";
import type { ListProjectsQuery } from "@/api/projects/projects.schema";
import { toPrismaRange } from "@/api/shared/pagination";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { buildPaginationMeta, type PaginationMeta } from "@/utils/api-response";

/**
 * Public project queries.
 *
 * Every filter here is additive on top of `status: PUBLISHED`. Draft and
 * archived rows are not reachable from these endpoints under any query —
 * that constraint lives in one place rather than being re-stated per route.
 */
function publishedWhere(query?: ListProjectsQuery): Prisma.ProjectWhereInput {
  const where: Prisma.ProjectWhereInput = { status: "PUBLISHED" };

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

/** Columns a summary needs. `longDescription` stays in the database. */
const SUMMARY_SELECT = {
  id: true,
  slug: true,
  name: true,
  description: true,
  coverImageUrl: true,
  techStack: true,
  githubUrl: true,
  liveUrl: true,
  featured: true,
  position: true,
  publishedAt: true,
} satisfies Prisma.ProjectSelect;

export async function listPublishedProjects(
  query: ListProjectsQuery,
): Promise<{ items: ProjectSummaryDto[]; meta: PaginationMeta }> {
  const where = publishedWhere(query);
  const { skip, take } = toPrismaRange(query);

  // One round trip for both the page and the count.
  const [rows, total] = await prisma.$transaction([
    prisma.project.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: [{ position: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    prisma.project.count({ where }),
  ]);

  return {
    items: rows.map(toProjectSummaryDto),
    meta: buildPaginationMeta({ page: query.page, pageSize: query.pageSize, total }),
  };
}

export async function getPublishedProjectBySlug(slug: string): Promise<ProjectDetailDto> {
  const project = await prisma.project.findFirst({
    where: { slug, status: "PUBLISHED" },
  });

  if (!project) {
    // Deliberately identical whether the project is missing or merely a draft:
    // the public API should not reveal that an unpublished slug exists.
    throw ApiError.notFound(`No published project exists at "${slug}".`);
  }

  return toProjectDetailDto(project);
}

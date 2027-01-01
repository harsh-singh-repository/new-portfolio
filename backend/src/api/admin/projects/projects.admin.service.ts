import type {
  CreateProjectInput,
  ListAdminProjectsQuery,
  ReorderProjectsInput,
  UpdateProjectInput,
} from "@/api/admin/projects/projects.admin.schema";
import type { Prisma, Project, PublishStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { uniqueSlug } from "@/utils/slug";

/**
 * Admin project management.
 *
 * Unlike the public service this sees every row regardless of status — that is
 * the whole point of the dashboard — so none of these queries filter on
 * `PUBLISHED`.
 */

export interface AdminProjectDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  longDescription: string | null;
  coverImageUrl: string | null;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  position: number;
  status: PublishStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toAdminProjectDto(project: Project): AdminProjectDto {
  return {
    id: project.id,
    slug: project.slug,
    name: project.name,
    description: project.description,
    longDescription: project.longDescription,
    coverImageUrl: project.coverImageUrl,
    techStack: project.techStack,
    githubUrl: project.githubUrl,
    liveUrl: project.liveUrl,
    featured: project.featured,
    position: project.position,
    status: project.status,
    publishedAt: project.publishedAt?.toISOString() ?? null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export async function listAdminProjects(query: ListAdminProjectsQuery): Promise<AdminProjectDto[]> {
  const where: Prisma.ProjectWhereInput = {};

  if (query.status) where.status = query.status as PublishStatus;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.project.findMany({
    where,
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
  });

  return rows.map(toAdminProjectDto);
}

export async function getAdminProject(id: string): Promise<AdminProjectDto> {
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) throw ApiError.notFound("That project does not exist.");
  return toAdminProjectDto(project);
}

/**
 * Keep `publishedAt` consistent with `status`.
 *
 * Set on the first transition to PUBLISHED and preserved thereafter, so that
 * unpublishing and republishing does not silently reorder a list sorted by
 * publication date.
 */
function resolvePublishedAt(params: {
  nextStatus: PublishStatus;
  currentPublishedAt: Date | null;
}): Date | null {
  if (params.nextStatus !== "PUBLISHED") return params.currentPublishedAt;
  return params.currentPublishedAt ?? new Date();
}

export async function createProject(input: CreateProjectInput): Promise<AdminProjectDto> {
  const slug = await uniqueSlug(input.slug ?? input.name, async (candidate) => {
    const existing = await prisma.project.findUnique({ where: { slug: candidate } });
    return existing !== null;
  });

  const project = await prisma.project.create({
    data: {
      slug,
      name: input.name,
      description: input.description,
      longDescription: input.longDescription,
      coverImageUrl: input.coverImageUrl,
      techStack: input.techStack,
      githubUrl: input.githubUrl,
      liveUrl: input.liveUrl,
      featured: input.featured,
      position: input.position,
      status: input.status as PublishStatus,
      publishedAt: resolvePublishedAt({
        nextStatus: input.status as PublishStatus,
        currentPublishedAt: null,
      }),
    },
  });

  return toAdminProjectDto(project);
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<AdminProjectDto> {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That project does not exist.");

  // Only re-derive the slug when one was explicitly supplied. Renaming a
  // project must not silently change its public URL and break inbound links.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    slug = await uniqueSlug(input.slug, async (candidate) => {
      const clash = await prisma.project.findUnique({ where: { slug: candidate } });
      return clash !== null && clash.id !== id;
    });
  }

  const nextStatus = (input.status as PublishStatus | undefined) ?? existing.status;

  const project = await prisma.project.update({
    where: { id },
    data: {
      slug,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.longDescription !== undefined ? { longDescription: input.longDescription } : {}),
      ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
      ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
      ...(input.githubUrl !== undefined ? { githubUrl: input.githubUrl } : {}),
      ...(input.liveUrl !== undefined ? { liveUrl: input.liveUrl } : {}),
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      status: nextStatus,
      publishedAt: resolvePublishedAt({
        nextStatus,
        currentPublishedAt: existing.publishedAt,
      }),
    },
  });

  return toAdminProjectDto(project);
}

export async function deleteProject(id: string): Promise<void> {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That project does not exist.");
  await prisma.project.delete({ where: { id } });
}

/**
 * Apply a new ordering in one transaction.
 *
 * All-or-nothing: a partially applied reorder would leave the list in a state
 * matching neither the old order nor the new one.
 */
export async function reorderProjects(input: ReorderProjectsInput): Promise<void> {
  await prisma.$transaction(
    input.order.map((entry) =>
      prisma.project.update({
        where: { id: entry.id },
        data: { position: entry.position },
      }),
    ),
  );
}

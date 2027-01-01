import type { Project } from "@/generated/prisma/client";

export interface ProjectSummaryDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  coverImageUrl: string | null;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  position: number;
  publishedAt: string | null;
}

export interface ProjectDetailDto extends ProjectSummaryDto {
  longDescription: string | null;
}

/**
 * Exactly the columns a summary reads — notably not `longDescription`, which
 * only the detail endpoint returns. Stated as a type so listing queries can
 * `select` these and leave the large column in the database.
 */
export type ProjectSummaryRow = Pick<
  Project,
  | "id"
  | "slug"
  | "name"
  | "description"
  | "coverImageUrl"
  | "techStack"
  | "githubUrl"
  | "liveUrl"
  | "featured"
  | "position"
  | "publishedAt"
>;

/** Dates are serialized as ISO strings so the JSON contract is explicit. */
export function toProjectSummaryDto(project: ProjectSummaryRow): ProjectSummaryDto {
  return {
    id: project.id,
    slug: project.slug,
    name: project.name,
    description: project.description,
    coverImageUrl: project.coverImageUrl,
    techStack: project.techStack,
    githubUrl: project.githubUrl,
    liveUrl: project.liveUrl,
    featured: project.featured,
    position: project.position,
    publishedAt: project.publishedAt?.toISOString() ?? null,
  };
}

export function toProjectDetailDto(project: Project): ProjectDetailDto {
  return {
    ...toProjectSummaryDto(project),
    longDescription: project.longDescription,
  };
}

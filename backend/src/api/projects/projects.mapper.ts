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

/** Dates are serialized as ISO strings so the JSON contract is explicit. */
export function toProjectSummaryDto(project: Project): ProjectSummaryDto {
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

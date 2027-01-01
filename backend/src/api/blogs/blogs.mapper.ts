import type { Admin, BlogPost, BlogTag } from "@/generated/prisma/client";

/** A post joined with the relations the public endpoints always select. */
export type BlogPostWithRelations = BlogPost & {
  tags: BlogTag[];
  author: Pick<Admin, "name"> | null;
};

export interface BlogTagDto {
  slug: string;
  name: string;
}

export interface BlogPostSummaryDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  publishedAt: string | null;
  readingMinutes: number;
  featured: boolean;
  tags: BlogTagDto[];
}

export interface BlogPostDetailDto extends BlogPostSummaryDto {
  /** Raw markdown. Rendered and sanitized by the client in Phase 6. */
  content: string;
  authorName: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
}

export function toBlogTagDto(tag: BlogTag): BlogTagDto {
  return { slug: tag.slug, name: tag.name };
}

export function toBlogPostSummaryDto(post: BlogPostWithRelations): BlogPostSummaryDto {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    description: post.description,
    coverImageUrl: post.coverImageUrl,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    readingMinutes: post.readingMinutes,
    featured: post.featured,
    tags: post.tags.map(toBlogTagDto),
  };
}

export function toBlogPostDetailDto(post: BlogPostWithRelations): BlogPostDetailDto {
  return {
    ...toBlogPostSummaryDto(post),
    content: post.content,
    // Only the display name is exposed — never the author's email or id.
    authorName: post.author?.name ?? null,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    updatedAt: post.updatedAt.toISOString(),
  };
}

import type { Admin, BlogPost, BlogTag } from "@/generated/prisma/client";

/** A post joined with the relations the public endpoints always select. */
export type BlogPostWithRelations = BlogPost & {
  tags: BlogTag[];
  author: Pick<Admin, "name"> | null;
};

/**
 * Exactly the columns a summary reads.
 *
 * Stated as a type so the listing queries can `select` these and nothing else.
 * Listings previously selected whole rows — including `content`, the full
 * markdown body of every post — and then dropped it here, so a page of 50
 * posts transferred megabytes out of the database to render cards that never
 * show a word of it.
 */
export type BlogPostSummaryRow = Pick<
  BlogPost,
  | "id"
  | "slug"
  | "title"
  | "description"
  | "coverImageUrl"
  | "publishedAt"
  | "readingMinutes"
  | "featured"
> & { tags: Array<Pick<BlogTag, "slug" | "name">> };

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

export function toBlogTagDto(tag: Pick<BlogTag, "slug" | "name">): BlogTagDto {
  return { slug: tag.slug, name: tag.name };
}

export function toBlogPostSummaryDto(post: BlogPostSummaryRow): BlogPostSummaryDto {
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

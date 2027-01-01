import {
  toBlogPostDetailDto,
  toBlogPostSummaryDto,
  toBlogTagDto,
  type BlogPostDetailDto,
  type BlogPostSummaryDto,
  type BlogTagDto,
} from "@/api/blogs/blogs.mapper";
import type { ListBlogsQuery } from "@/api/blogs/blogs.schema";
import { toPrismaRange } from "@/api/shared/pagination";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { buildPaginationMeta, type PaginationMeta } from "@/utils/api-response";

/** Relations every public post response includes. */
const PUBLIC_INCLUDE = {
  tags: { orderBy: { name: "asc" } },
  author: { select: { name: true } },
} satisfies Prisma.BlogPostInclude;

/**
 * Columns a summary needs, and no others.
 *
 * Notably excludes `content`. Only the detail endpoint returns the markdown
 * body, so there is no reason for a listing to read it out of the database.
 */
const SUMMARY_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  coverImageUrl: true,
  publishedAt: true,
  readingMinutes: true,
  featured: true,
  tags: { select: { slug: true, name: true }, orderBy: { name: "asc" } },
} satisfies Prisma.BlogPostSelect;

/**
 * Only published posts are ever reachable publicly. A post with a future
 * `publishedAt` is also withheld, so scheduling a post works simply by
 * setting the date ahead.
 */
function publishedWhere(query?: ListBlogsQuery): Prisma.BlogPostWhereInput {
  const where: Prisma.BlogPostWhereInput = {
    status: "PUBLISHED",
    publishedAt: { not: null, lte: new Date() },
  };

  if (query?.featured !== undefined) {
    where.featured = query.featured;
  }

  if (query?.tag) {
    where.tags = { some: { slug: query.tag } };
  }

  if (query?.search) {
    where.OR = [
      { title: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function listPublishedPosts(
  query: ListBlogsQuery,
): Promise<{ items: BlogPostSummaryDto[]; meta: PaginationMeta }> {
  const where = publishedWhere(query);
  const { skip, take } = toPrismaRange(query);

  const [rows, total] = await prisma.$transaction([
    prisma.blogPost.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: [{ publishedAt: "desc" }],
      skip,
      take,
    }),
    prisma.blogPost.count({ where }),
  ]);

  return {
    items: rows.map(toBlogPostSummaryDto),
    meta: buildPaginationMeta({ page: query.page, pageSize: query.pageSize, total }),
  };
}

export async function getPublishedPostBySlug(slug: string): Promise<BlogPostDetailDto> {
  const post = await prisma.blogPost.findFirst({
    where: { slug, ...publishedWhere() },
    include: PUBLIC_INCLUDE,
  });

  if (!post) {
    throw ApiError.notFound(`No published article exists at "${slug}".`);
  }

  return toBlogPostDetailDto(post);
}

/**
 * Posts related to the given one, by shared tags.
 *
 * Falls back to the most recent posts when the article has no tags, so the
 * "related" section is never empty on a site that has other content.
 */
export async function getRelatedPosts(slug: string, limit = 3): Promise<BlogPostSummaryDto[]> {
  const post = await prisma.blogPost.findFirst({
    where: { slug, ...publishedWhere() },
    select: { id: true, tags: { select: { id: true } } },
  });

  if (!post) {
    throw ApiError.notFound(`No published article exists at "${slug}".`);
  }

  const tagIds = post.tags.map((tag) => tag.id);

  const byTag = tagIds.length
    ? await prisma.blogPost.findMany({
        where: {
          ...publishedWhere(),
          id: { not: post.id },
          tags: { some: { id: { in: tagIds } } },
        },
        select: SUMMARY_SELECT,
        orderBy: [{ publishedAt: "desc" }],
        take: limit,
      })
    : [];

  if (byTag.length >= limit) {
    return byTag.map(toBlogPostSummaryDto);
  }

  const exclude = [post.id, ...byTag.map((item) => item.id)];
  const filler = await prisma.blogPost.findMany({
    where: { ...publishedWhere(), id: { notIn: exclude } },
    select: SUMMARY_SELECT,
    orderBy: [{ publishedAt: "desc" }],
    take: limit - byTag.length,
  });

  return [...byTag, ...filler].map(toBlogPostSummaryDto);
}

/**
 * Tags that have at least one published post.
 *
 * Tags attached only to drafts are omitted — a public filter that returns
 * nothing is worse than not offering the filter.
 */
export async function listPublicTags(): Promise<Array<BlogTagDto & { postCount: number }>> {
  const tags = await prisma.blogTag.findMany({
    where: { posts: { some: publishedWhere() } },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { posts: { where: publishedWhere() } } },
    },
  });

  return tags.map((tag) => ({
    ...toBlogTagDto(tag),
    postCount: tag._count.posts,
  }));
}

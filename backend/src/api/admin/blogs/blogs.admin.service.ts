import type {
  CreateBlogInput,
  ListAdminBlogsQuery,
  UpdateBlogInput,
} from "@/api/admin/blogs/blogs.admin.schema";
import type { Admin, BlogPost, BlogTag, Prisma, PublishStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { estimateReadingMinutes } from "@/utils/reading-time";
import { slugify, uniqueSlug } from "@/utils/slug";

/**
 * Admin blog management.
 *
 * Sees every post regardless of status. Markdown is stored as written and
 * only rendered — and sanitized — at read time on the frontend, so the
 * database never holds HTML that could be served back verbatim.
 */

type BlogWithRelations = BlogPost & {
  tags: BlogTag[];
  author: Pick<Admin, "name"> | null;
};

const ADMIN_INCLUDE = {
  tags: { orderBy: { name: "asc" } },
  author: { select: { name: true } },
} satisfies Prisma.BlogPostInclude;

export interface AdminBlogDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  coverImageUrl: string | null;
  status: PublishStatus;
  publishedAt: string | null;
  readingMinutes: number;
  featured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  authorName: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

function toAdminBlogDto(post: BlogWithRelations): AdminBlogDto {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    description: post.description,
    content: post.content,
    coverImageUrl: post.coverImageUrl,
    status: post.status,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    readingMinutes: post.readingMinutes,
    featured: post.featured,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    authorName: post.author?.name ?? null,
    tags: post.tags.map((tag) => tag.name),
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

/**
 * Resolve tag names to rows, creating any that are new.
 *
 * Matching is by slug, so "Web Dev", "web dev" and "Web-Dev" collapse to one
 * tag instead of three near-duplicates cluttering the public filter.
 */
async function resolveTagIds(names: string[]): Promise<string[]> {
  const unique = new Map<string, string>();
  for (const name of names) {
    const slug = slugify(name);
    if (slug && !unique.has(slug)) unique.set(slug, name.trim());
  }

  const ids: string[] = [];
  for (const [slug, name] of unique) {
    const tag = await prisma.blogTag.upsert({
      where: { slug },
      create: { slug, name },
      // Existing tags keep their original casing; the first spelling wins.
      update: {},
    });
    ids.push(tag.id);
  }

  return ids;
}

/** Remove tags that no longer belong to any post. */
async function pruneOrphanTags(): Promise<void> {
  await prisma.blogTag.deleteMany({ where: { posts: { none: {} } } });
}

export async function listAdminBlogs(query: ListAdminBlogsQuery): Promise<AdminBlogDto[]> {
  const where: Prisma.BlogPostWhereInput = {};
  if (query.status) where.status = query.status as PublishStatus;
  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.blogPost.findMany({
    where,
    include: ADMIN_INCLUDE,
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
  });

  return rows.map(toAdminBlogDto);
}

export async function getAdminBlog(id: string): Promise<AdminBlogDto> {
  const post = await prisma.blogPost.findUnique({ where: { id }, include: ADMIN_INCLUDE });
  if (!post) throw ApiError.notFound("That article does not exist.");
  return toAdminBlogDto(post);
}

/**
 * Decide the publication timestamp.
 *
 * An explicit value always wins, which is what makes backdating and
 * scheduling work. Otherwise it is stamped on the first publish and preserved
 * across later unpublish/republish cycles.
 */
function resolvePublishedAt(params: {
  explicit: string | null | undefined;
  nextStatus: PublishStatus;
  current: Date | null;
}): Date | null {
  if (params.explicit) return new Date(params.explicit);
  if (params.nextStatus !== "PUBLISHED") return params.current;
  return params.current ?? new Date();
}

export async function createBlog(input: CreateBlogInput, authorId: string): Promise<AdminBlogDto> {
  const slug = await uniqueSlug(input.slug ?? input.title, async (candidate) => {
    const existing = await prisma.blogPost.findUnique({ where: { slug: candidate } });
    return existing !== null;
  });

  const tagIds = await resolveTagIds(input.tags);

  const post = await prisma.blogPost.create({
    data: {
      slug,
      title: input.title,
      description: input.description,
      content: input.content,
      coverImageUrl: input.coverImageUrl,
      status: input.status as PublishStatus,
      featured: input.featured,
      readingMinutes: estimateReadingMinutes(input.content),
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
      authorId,
      publishedAt: resolvePublishedAt({
        explicit: input.publishedAt,
        nextStatus: input.status as PublishStatus,
        current: null,
      }),
      tags: { connect: tagIds.map((id) => ({ id })) },
    },
    include: ADMIN_INCLUDE,
  });

  return toAdminBlogDto(post);
}

export async function updateBlog(id: string, input: UpdateBlogInput): Promise<AdminBlogDto> {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That article does not exist.");

  // Only re-derive the slug when one was explicitly supplied: retitling a
  // published article must not silently change its public URL.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    slug = await uniqueSlug(input.slug, async (candidate) => {
      const clash = await prisma.blogPost.findUnique({ where: { slug: candidate } });
      return clash !== null && clash.id !== id;
    });
  }

  const nextStatus = (input.status as PublishStatus | undefined) ?? existing.status;

  const post = await prisma.blogPost.update({
    where: { id },
    data: {
      slug,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.content !== undefined
        ? {
            content: input.content,
            // Recomputed with the body, never allowed to drift from it.
            readingMinutes: estimateReadingMinutes(input.content),
          }
        : {}),
      ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
      ...(input.tags !== undefined
        ? { tags: { set: (await resolveTagIds(input.tags)).map((tagId) => ({ id: tagId })) } }
        : {}),
      status: nextStatus,
      publishedAt: resolvePublishedAt({
        explicit: input.publishedAt,
        nextStatus,
        current: existing.publishedAt,
      }),
    },
    include: ADMIN_INCLUDE,
  });

  if (input.tags !== undefined) await pruneOrphanTags();

  return toAdminBlogDto(post);
}

export async function deleteBlog(id: string): Promise<void> {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That article does not exist.");

  await prisma.blogPost.delete({ where: { id } });
  await pruneOrphanTags();
}

/** Every tag, with usage counts, for the editor's suggestions. */
export async function listAdminTags(): Promise<
  Array<{ slug: string; name: string; count: number }>
> {
  const tags = await prisma.blogTag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { posts: true } } },
  });

  return tags.map((tag) => ({ slug: tag.slug, name: tag.name, count: tag._count.posts }));
}

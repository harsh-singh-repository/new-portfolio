import { z } from "zod";

import { publishStatusSchema } from "@/api/admin/projects/projects.admin.schema";
import { patchDateTime, patchText, patchUrl } from "@/api/admin/shared/patch-fields";
import { SLUG_PATTERN } from "@/utils/slug";

/**
 * Declared without defaults so the update schema can reuse them.
 * `createBlogSchema.partial()` would keep the defaults and silently wipe an
 * article's body on a one-field PATCH — see `shared/patch-fields.ts`.
 */
const fields = {
  title: z.string().trim().min(1, "Give the article a title.").max(180),
  slug: z
    .string()
    .trim()
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens.")
    .max(80),
  description: z
    .string()
    .trim()
    .min(1, "Add a short summary.")
    .max(300, "Keep the summary under 300 characters."),
  /** Markdown source. Rendered and sanitized at read time, never stored as HTML. */
  content: z.string().max(200_000, "That article is extremely long."),
  coverImageUrl: patchUrl,
  /**
   * Tag names as typed. The service slugifies and upserts them, so the
   * dashboard never has to know tag ids.
   */
  tags: z.array(z.string().trim().min(1).max(40)).max(10, "Ten tags is plenty."),
  featured: z.boolean(),
  status: publishStatusSchema,
  /**
   * Explicit publication date, so an article can be backdated or scheduled.
   * Omitted means "now" on the first publish.
   */
  publishedAt: patchDateTime,
  seoTitle: patchText(180),
  seoDescription: patchText(320),
};

export const createBlogSchema = z.object({
  title: fields.title,
  slug: fields.slug.optional(),
  description: fields.description,
  content: fields.content.default(""),
  coverImageUrl: fields.coverImageUrl,
  tags: fields.tags.default([]),
  featured: fields.featured.default(false),
  status: fields.status.default("DRAFT"),
  publishedAt: fields.publishedAt,
  seoTitle: fields.seoTitle,
  seoDescription: fields.seoDescription,
});

export type CreateBlogInput = z.infer<typeof createBlogSchema>;

export const updateBlogSchema = z.object({
  title: fields.title.optional(),
  slug: fields.slug.optional(),
  description: fields.description.optional(),
  content: fields.content.optional(),
  coverImageUrl: fields.coverImageUrl,
  tags: fields.tags.optional(),
  featured: fields.featured.optional(),
  status: fields.status.optional(),
  publishedAt: fields.publishedAt,
  seoTitle: fields.seoTitle,
  seoDescription: fields.seoDescription,
});

export type UpdateBlogInput = z.infer<typeof updateBlogSchema>;

export const blogIdParamsSchema = z.object({ id: z.string().min(1).max(64) });
export type BlogIdParams = z.infer<typeof blogIdParamsSchema>;

export const listAdminBlogsQuerySchema = z.object({
  status: publishStatusSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});
export type ListAdminBlogsQuery = z.infer<typeof listAdminBlogsQuerySchema>;

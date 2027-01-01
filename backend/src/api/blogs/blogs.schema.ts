import { z } from "zod";

import { paginationSchema } from "@/api/shared/pagination";
import { SLUG_PATTERN } from "@/utils/slug";

const booleanFilter = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

export const listBlogsQuerySchema = paginationSchema.extend({
  /** Filter by tag slug. */
  tag: z.string().regex(SLUG_PATTERN).optional(),
  featured: booleanFilter,
  /** Case-insensitive match against title and description. */
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListBlogsQuery = z.infer<typeof listBlogsQuerySchema>;

export const blogSlugParamsSchema = z.object({
  slug: z
    .string()
    .regex(SLUG_PATTERN, "Slug must be lowercase alphanumeric segments separated by hyphens."),
});

export type BlogSlugParams = z.infer<typeof blogSlugParamsSchema>;

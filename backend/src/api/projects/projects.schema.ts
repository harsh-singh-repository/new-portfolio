import { z } from "zod";

import { paginationSchema } from "@/api/shared/pagination";
import { SLUG_PATTERN } from "@/utils/slug";

/**
 * `?featured=true` filters to the homepage selection. Accepts the string
 * forms a query string can actually carry.
 */
const featuredFilter = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

export const listProjectsQuerySchema = paginationSchema.extend({
  featured: featuredFilter,
  /** Case-insensitive match against name and description. */
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const projectSlugParamsSchema = z.object({
  slug: z
    .string()
    .regex(SLUG_PATTERN, "Slug must be lowercase alphanumeric segments separated by hyphens."),
});

export type ProjectSlugParams = z.infer<typeof projectSlugParamsSchema>;

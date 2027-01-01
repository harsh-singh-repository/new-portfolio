import { z } from "zod";

import { paginationSchema } from "@/api/shared/pagination";
import { ComponentCategory } from "@/generated/prisma/enums";
import { SLUG_PATTERN } from "@/utils/slug";

/** Derived from the Prisma enum so the two cannot drift apart. */
export const componentCategorySchema = z.enum(
  Object.values(ComponentCategory) as [string, ...string[]],
);

export const listComponentsQuerySchema = paginationSchema.extend({
  category: componentCategorySchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  featured: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type ListComponentsQuery = z.infer<typeof listComponentsQuerySchema>;

export const componentSlugParamsSchema = z.object({
  slug: z
    .string()
    .regex(SLUG_PATTERN, "Slug must be lowercase alphanumeric segments separated by hyphens."),
});

export type ComponentSlugParams = z.infer<typeof componentSlugParamsSchema>;

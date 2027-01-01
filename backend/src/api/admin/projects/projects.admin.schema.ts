import { z } from "zod";

import { patchText, patchUrl } from "@/api/admin/shared/patch-fields";
import { PublishStatus } from "@/generated/prisma/enums";
import { SLUG_PATTERN } from "@/utils/slug";

export const publishStatusSchema = z.enum(Object.values(PublishStatus) as [string, ...string[]]);

/**
 * Field definitions, declared once and without defaults.
 *
 * The update schema is built from these directly rather than as
 * `createProjectSchema.partial()`, because `.partial()` does not strip
 * `.default()` — an absent `techStack` would still arrive as `[]` and wipe
 * the stored value. See `shared/patch-fields.ts`.
 */
const fields = {
  name: z.string().trim().min(1, "Give the project a name.").max(120),
  slug: z
    .string()
    .trim()
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens.")
    .max(80),
  description: z
    .string()
    .trim()
    .min(1, "Add a one or two line description.")
    .max(300, "Keep the card description under 300 characters."),
  longDescription: patchText(10_000),
  coverImageUrl: patchUrl,
  techStack: z.array(z.string().trim().min(1).max(40)).max(20, "Twenty technologies is plenty."),
  githubUrl: patchUrl,
  liveUrl: patchUrl,
  featured: z.boolean(),
  position: z.coerce.number().int().min(0).max(9999),
  status: publishStatusSchema,
};

export const createProjectSchema = z.object({
  name: fields.name,
  /** Derived from the name when omitted. */
  slug: fields.slug.optional(),
  description: fields.description,
  longDescription: fields.longDescription,
  coverImageUrl: fields.coverImageUrl,
  techStack: fields.techStack.default([]),
  githubUrl: fields.githubUrl,
  liveUrl: fields.liveUrl,
  featured: fields.featured.default(false),
  position: fields.position.default(0),
  status: fields.status.default("DRAFT"),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

/** Every field optional, with no defaults. Omitted keys stay untouched. */
export const updateProjectSchema = z.object({
  name: fields.name.optional(),
  slug: fields.slug.optional(),
  description: fields.description.optional(),
  longDescription: fields.longDescription,
  coverImageUrl: fields.coverImageUrl,
  techStack: fields.techStack.optional(),
  githubUrl: fields.githubUrl,
  liveUrl: fields.liveUrl,
  featured: fields.featured.optional(),
  position: fields.position.optional(),
  status: fields.status.optional(),
});

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const projectIdParamsSchema = z.object({
  id: z.string().min(1).max(64),
});
export type ProjectIdParams = z.infer<typeof projectIdParamsSchema>;

export const listAdminProjectsQuerySchema = z.object({
  status: publishStatusSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});
export type ListAdminProjectsQuery = z.infer<typeof listAdminProjectsQuerySchema>;

/** Bulk reorder, so dragging a list is one request rather than N. */
export const reorderProjectsSchema = z.object({
  order: z
    .array(z.object({ id: z.string().min(1), position: z.number().int().min(0).max(9999) }))
    .min(1)
    .max(200),
});
export type ReorderProjectsInput = z.infer<typeof reorderProjectsSchema>;

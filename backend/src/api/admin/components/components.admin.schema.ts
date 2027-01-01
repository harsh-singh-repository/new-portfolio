import { z } from "zod";

import { publishStatusSchema } from "@/api/admin/projects/projects.admin.schema";
import { patchText } from "@/api/admin/shared/patch-fields";
import { ComponentCategory } from "@/generated/prisma/enums";
import { SLUG_PATTERN } from "@/utils/slug";

export const componentCategorySchema = z.enum(
  Object.values(ComponentCategory) as [string, ...string[]],
);

/**
 * Registry reference.
 *
 * Validated as a shape only — the backend cannot know which implementations
 * the frontend ships, and should not pretend to. The frontend resolves it
 * against a static allowlist and renders "implementation not found" when it
 * matches nothing, so an unknown value is a visible content error rather than
 * a security problem.
 *
 * The pattern itself still matters: it keeps the value to `category/name`
 * segments, so a stored ref can never look like a path or a URL.
 */
const registryRefSchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use the form category/name, lowercase with hyphens.",
  )
  .max(80);

/**
 * Preview configuration.
 *
 * Declarative description of props: a control names a prop and offers values
 * for it. There is deliberately no field that could carry an expression, a
 * handler or markup — the frontend validates this again before use.
 */
const previewControlSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("select"),
    name: z.string().min(1).max(40),
    label: z.string().max(60).optional(),
    options: z.array(z.string().max(60)).min(1).max(12),
    default: z.string().max(60).optional(),
  }),
  z.object({
    type: z.literal("boolean"),
    name: z.string().min(1).max(40),
    label: z.string().max(60).optional(),
    default: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("text"),
    name: z.string().min(1).max(40),
    label: z.string().max(60).optional(),
    default: z.string().max(200).optional(),
    placeholder: z.string().max(60).optional(),
  }),
]);

const previewConfigSchema = z
  .object({
    controls: z.array(previewControlSchema).max(10).optional(),
    props: z
      .record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean()]))
      .optional(),
  })
  .nullish();

const fields = {
  name: z.string().trim().min(1, "Give the component a name.").max(80),
  slug: z
    .string()
    .trim()
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens.")
    .max(80),
  description: z
    .string()
    .trim()
    .min(1, "Add a one line description.")
    .max(300, "Keep the description under 300 characters."),
  category: componentCategorySchema,
  registryRef: registryRefSchema,
  dependencies: z.array(z.string().trim().min(1).max(60)).max(20),
  installCommand: patchText(300),
  usageExample: patchText(10_000),
  previewConfig: previewConfigSchema,
  status: publishStatusSchema,
  featured: z.boolean(),
  position: z.coerce.number().int().min(0).max(9999),
};

export const createComponentSchema = z.object({
  name: fields.name,
  slug: fields.slug.optional(),
  description: fields.description,
  category: fields.category.default("OTHER"),
  registryRef: fields.registryRef,
  dependencies: fields.dependencies.default([]),
  installCommand: fields.installCommand,
  usageExample: fields.usageExample,
  previewConfig: fields.previewConfig,
  status: fields.status.default("DRAFT"),
  featured: fields.featured.default(false),
  position: fields.position.default(0),
});

export type CreateComponentInput = z.infer<typeof createComponentSchema>;

/** No defaults, so an omitted key means "leave it alone". */
export const updateComponentSchema = z.object({
  name: fields.name.optional(),
  slug: fields.slug.optional(),
  description: fields.description.optional(),
  category: fields.category.optional(),
  registryRef: fields.registryRef.optional(),
  dependencies: fields.dependencies.optional(),
  installCommand: fields.installCommand,
  usageExample: fields.usageExample,
  previewConfig: fields.previewConfig,
  status: fields.status.optional(),
  featured: fields.featured.optional(),
  position: fields.position.optional(),
});

export type UpdateComponentInput = z.infer<typeof updateComponentSchema>;

export const componentIdParamsSchema = z.object({ id: z.string().min(1).max(64) });
export type ComponentIdParams = z.infer<typeof componentIdParamsSchema>;

export const listAdminComponentsQuerySchema = z.object({
  status: publishStatusSchema.optional(),
  category: componentCategorySchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});
export type ListAdminComponentsQuery = z.infer<typeof listAdminComponentsQuerySchema>;

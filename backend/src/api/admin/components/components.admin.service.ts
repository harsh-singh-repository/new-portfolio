import type {
  CreateComponentInput,
  ListAdminComponentsQuery,
  UpdateComponentInput,
} from "@/api/admin/components/components.admin.schema";
// `Prisma` is imported as a value, not a type: `Prisma.DbNull` is the sentinel
// that distinguishes "clear this JSON column" from "leave it alone".
import { Prisma } from "@/generated/prisma/client";
import type { Component, ComponentCategory, PublishStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import { uniqueSlug } from "@/utils/slug";

/**
 * Admin component management.
 *
 * Metadata only. The implementation lives in the frontend registry and is
 * never stored, uploaded or referenced by path — this service deals solely in
 * the opaque `registryRef` key.
 */

export interface AdminComponentDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ComponentCategory;
  registryRef: string;
  dependencies: string[];
  installCommand: string | null;
  usageExample: string | null;
  previewConfig: unknown;
  status: PublishStatus;
  featured: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

function toAdminComponentDto(component: Component): AdminComponentDto {
  return {
    id: component.id,
    slug: component.slug,
    name: component.name,
    description: component.description,
    category: component.category,
    registryRef: component.registryRef,
    dependencies: component.dependencies,
    installCommand: component.installCommand,
    usageExample: component.usageExample,
    previewConfig: component.previewConfig ?? null,
    status: component.status,
    featured: component.featured,
    position: component.position,
    createdAt: component.createdAt.toISOString(),
    updatedAt: component.updatedAt.toISOString(),
  };
}

export async function listAdminComponents(
  query: ListAdminComponentsQuery,
): Promise<AdminComponentDto[]> {
  const where: Prisma.ComponentWhereInput = {};
  if (query.status) where.status = query.status as PublishStatus;
  if (query.category) where.category = query.category as ComponentCategory;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
      { registryRef: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.component.findMany({
    where,
    orderBy: [{ category: "asc" }, { position: "asc" }, { name: "asc" }],
  });

  return rows.map(toAdminComponentDto);
}

export async function getAdminComponent(id: string): Promise<AdminComponentDto> {
  const component = await prisma.component.findUnique({ where: { id } });
  if (!component) throw ApiError.notFound("That component does not exist.");
  return toAdminComponentDto(component);
}

/** `registryRef` is unique: two entries cannot claim one implementation. */
async function assertRefAvailable(ref: string, exceptId?: string): Promise<void> {
  const existing = await prisma.component.findUnique({ where: { registryRef: ref } });
  if (existing && existing.id !== exceptId) {
    throw ApiError.conflict(`"${ref}" is already used by the component "${existing.name}".`);
  }
}

export async function createComponent(input: CreateComponentInput): Promise<AdminComponentDto> {
  await assertRefAvailable(input.registryRef);

  const slug = await uniqueSlug(input.slug ?? input.name, async (candidate) => {
    const existing = await prisma.component.findUnique({ where: { slug: candidate } });
    return existing !== null;
  });

  const component = await prisma.component.create({
    data: {
      slug,
      name: input.name,
      description: input.description,
      category: input.category as ComponentCategory,
      registryRef: input.registryRef,
      dependencies: input.dependencies,
      installCommand: input.installCommand,
      usageExample: input.usageExample,
      // `undefined` leaves the column at its default; `null` would clear it.
      previewConfig: input.previewConfig ?? undefined,
      status: input.status as PublishStatus,
      featured: input.featured,
      position: input.position,
    },
  });

  return toAdminComponentDto(component);
}

export async function updateComponent(
  id: string,
  input: UpdateComponentInput,
): Promise<AdminComponentDto> {
  const existing = await prisma.component.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That component does not exist.");

  if (input.registryRef && input.registryRef !== existing.registryRef) {
    await assertRefAvailable(input.registryRef, id);
  }

  // Renaming must not change the public URL, so the slug only moves when it
  // is explicitly edited.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    slug = await uniqueSlug(input.slug, async (candidate) => {
      const clash = await prisma.component.findUnique({ where: { slug: candidate } });
      return clash !== null && clash.id !== id;
    });
  }

  const component = await prisma.component.update({
    where: { id },
    data: {
      slug,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category as ComponentCategory } : {}),
      ...(input.registryRef !== undefined ? { registryRef: input.registryRef } : {}),
      ...(input.dependencies !== undefined ? { dependencies: input.dependencies } : {}),
      ...(input.installCommand !== undefined ? { installCommand: input.installCommand } : {}),
      ...(input.usageExample !== undefined ? { usageExample: input.usageExample } : {}),
      ...(input.previewConfig !== undefined
        ? {
            previewConfig:
              input.previewConfig === null
                ? Prisma.DbNull
                : (input.previewConfig as Prisma.InputJsonValue),
          }
        : {}),
      ...(input.status !== undefined ? { status: input.status as PublishStatus } : {}),
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
    },
  });

  return toAdminComponentDto(component);
}

export async function deleteComponent(id: string): Promise<void> {
  const existing = await prisma.component.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("That component does not exist.");
  await prisma.component.delete({ where: { id } });
}

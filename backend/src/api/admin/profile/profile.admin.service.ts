import type {
  BulkUpdateSocialLinksInput,
  UpdateProfileInput,
  UpdateSocialLinkInput,
} from "@/api/admin/profile/profile.admin.schema";
import type {
  AvailabilityStatus,
  Profile,
  SocialLink,
  SocialPlatform,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";

/**
 * Admin profile and social link management.
 *
 * The profile is a database-enforced singleton, so there is no id to address:
 * these read and write the one row that exists.
 */

export interface AdminProfileDto {
  id: string;
  name: string;
  role: string;
  intro: string;
  bio: string;
  location: string;
  email: string;
  availability: AvailabilityStatus;
  availabilityLabel: string;
  avatarUrl: string | null;
  resumeUrl: string | null;
  bookingUrl: string | null;
  updatedAt: string;
}

export interface AdminSocialLinkDto {
  platform: SocialPlatform;
  label: string;
  url: string | null;
  position: number;
  visible: boolean;
}

function toAdminProfileDto(profile: Profile): AdminProfileDto {
  return {
    id: profile.id,
    name: profile.name,
    role: profile.role,
    intro: profile.intro,
    bio: profile.bio,
    location: profile.location,
    email: profile.email,
    availability: profile.availability,
    availabilityLabel: profile.availabilityLabel,
    avatarUrl: profile.avatarUrl,
    resumeUrl: profile.resumeUrl,
    bookingUrl: profile.bookingUrl,
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function toAdminSocialLinkDto(link: SocialLink): AdminSocialLinkDto {
  return {
    platform: link.platform,
    label: link.label,
    url: link.url,
    position: link.position,
    visible: link.visible,
  };
}

async function requireProfile(): Promise<Profile> {
  const profile = await prisma.profile.findFirst();
  if (!profile) {
    throw ApiError.notFound("No profile row exists. Run `npm run db:seed` to initialize it.");
  }
  return profile;
}

export async function getAdminProfile(): Promise<AdminProfileDto> {
  return toAdminProfileDto(await requireProfile());
}

export async function updateProfile(input: UpdateProfileInput): Promise<AdminProfileDto> {
  const existing = await requireProfile();

  // Spread only the keys actually present: a `PATCH` that omits a field must
  // leave it alone, and passing `undefined` through to Prisma would do that
  // anyway but makes the intent far less obvious.
  const profile = await prisma.profile.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.intro !== undefined ? { intro: input.intro } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.availability !== undefined
        ? { availability: input.availability as AvailabilityStatus }
        : {}),
      ...(input.availabilityLabel !== undefined
        ? { availabilityLabel: input.availabilityLabel }
        : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      ...(input.resumeUrl !== undefined ? { resumeUrl: input.resumeUrl } : {}),
      ...(input.bookingUrl !== undefined ? { bookingUrl: input.bookingUrl } : {}),
    },
  });

  return toAdminProfileDto(profile);
}

export async function listAdminSocialLinks(): Promise<AdminSocialLinkDto[]> {
  const links = await prisma.socialLink.findMany({
    orderBy: [{ position: "asc" }, { platform: "asc" }],
  });
  return links.map(toAdminSocialLinkDto);
}

export async function updateSocialLink(
  platform: SocialPlatform,
  input: UpdateSocialLinkInput,
): Promise<AdminSocialLinkDto> {
  const existing = await prisma.socialLink.findUnique({ where: { platform } });

  // Platforms are seeded, but creating on demand means adding one to the enum
  // does not require a data migration before it can be used.
  const link = existing
    ? await prisma.socialLink.update({
        where: { platform },
        data: {
          ...(input.url !== undefined ? { url: input.url } : {}),
          ...(input.label !== undefined ? { label: input.label } : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
          ...(input.visible !== undefined ? { visible: input.visible } : {}),
        },
      })
    : await prisma.socialLink.create({
        data: {
          platform,
          label: input.label ?? platform,
          url: input.url ?? null,
          position: input.position ?? 0,
          visible: input.visible ?? true,
        },
      });

  return toAdminSocialLinkDto(link);
}

/** Save the whole set atomically, so a partial save cannot be observed. */
export async function bulkUpdateSocialLinks(
  input: BulkUpdateSocialLinksInput,
): Promise<AdminSocialLinkDto[]> {
  await prisma.$transaction(
    input.links.map((link) =>
      prisma.socialLink.upsert({
        where: { platform: link.platform as SocialPlatform },
        create: {
          platform: link.platform as SocialPlatform,
          label: link.platform,
          url: link.url,
          position: link.position ?? 0,
          visible: link.visible ?? true,
        },
        update: {
          url: link.url,
          ...(link.position !== undefined ? { position: link.position } : {}),
          ...(link.visible !== undefined ? { visible: link.visible } : {}),
        },
      }),
    ),
  );

  return listAdminSocialLinks();
}

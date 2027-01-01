import {
  toProfileDto,
  toSocialLinkDto,
  type ProfilePayloadDto,
} from "@/api/profile/profile.mapper";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";

/**
 * Read the site owner's profile and visible social links.
 *
 * Exactly one Profile row exists (enforced by the unique `singleton` column),
 * so this reads the first row rather than taking an id.
 */
export async function getPublicProfile(): Promise<ProfilePayloadDto> {
  const [profile, socialLinks] = await Promise.all([
    prisma.profile.findFirst(),
    prisma.socialLink.findMany({
      where: { visible: true },
      orderBy: [{ position: "asc" }, { platform: "asc" }],
    }),
  ]);

  if (!profile) {
    // The seed creates this row. Reaching here means the database was never
    // seeded, which is a setup problem rather than a missing resource.
    throw ApiError.notFound(
      "No profile has been created yet. Run `npm run db:seed` to initialize it.",
    );
  }

  return {
    profile: toProfileDto(profile),
    socialLinks: socialLinks.map(toSocialLinkDto),
  };
}

import { z } from "zod";

import { patchUrl } from "@/api/admin/shared/patch-fields";
import { AvailabilityStatus, SocialPlatform } from "@/generated/prisma/enums";

/**
 * Empty string clears the field; an absent key leaves it untouched.
 *
 * Mapping `undefined` to `null` here would mean a PATCH of one profile field
 * silently wiped the avatar, resume and booking links — "not sent" is not the
 * same instruction as "clear it". See `shared/patch-fields.ts`.
 */
const nullableUrl = patchUrl;

export const availabilitySchema = z.enum(
  Object.values(AvailabilityStatus) as [string, ...string[]],
);

/**
 * Profile update.
 *
 * Every field is optional so the dashboard can send a partial patch, but the
 * required text fields reject an empty string — the public hero renders them
 * directly and a blank name or role would simply break the page.
 */
export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Your name cannot be empty.").max(120).optional(),
  role: z.string().trim().min(1, "Add a role.").max(120).optional(),
  intro: z
    .string()
    .trim()
    .min(1, "Add an introduction.")
    .max(400, "Keep the hero introduction under 400 characters.")
    .optional(),

  /**
   * Optional details, where empty means "not published yet".
   *
   * These must accept an empty string. A profile that has not filled them in
   * yet is a legitimate state the public site renders as a placeholder — and
   * if the schema rejected it, the form could never be submitted at all until
   * every one of them happened to be valid.
   */
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(120).optional(),
  email: z.union([z.email("Enter a valid email address.").max(255), z.literal("")]).optional(),
  availability: availabilitySchema.optional(),
  availabilityLabel: z.string().trim().min(1).max(60).optional(),
  avatarUrl: nullableUrl,
  resumeUrl: nullableUrl,
  bookingUrl: nullableUrl,
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const socialPlatformSchema = z.enum(Object.values(SocialPlatform) as [string, ...string[]]);

export const updateSocialLinkSchema = z.object({
  url: nullableUrl,
  label: z.string().trim().min(1).max(40).optional(),
  position: z.coerce.number().int().min(0).max(99).optional(),
  visible: z.boolean().optional(),
});
export type UpdateSocialLinkInput = z.infer<typeof updateSocialLinkSchema>;

export const socialPlatformParamsSchema = z.object({
  platform: socialPlatformSchema,
});
export type SocialPlatformParams = z.infer<typeof socialPlatformParamsSchema>;

/** Save the whole list in one request, which is how the form submits. */
export const bulkUpdateSocialLinksSchema = z.object({
  links: z
    .array(
      z.object({
        platform: socialPlatformSchema,
        url: nullableUrl,
        position: z.coerce.number().int().min(0).max(99).optional(),
        visible: z.boolean().optional(),
      }),
    )
    .max(20),
});
export type BulkUpdateSocialLinksInput = z.infer<typeof bulkUpdateSocialLinksSchema>;

import type { Profile, SocialLink } from "@/generated/prisma/client";

/**
 * Database row to public DTO.
 *
 * Mapping explicitly — rather than returning the Prisma object — means a
 * column added later is not silently published to the internet. Internal
 * fields (`id`, `singleton`, timestamps) stay server-side.
 */

export interface ProfileDto {
  name: string;
  role: string;
  intro: string;
  bio: string;
  location: string;
  email: string;
  availability: Profile["availability"];
  availabilityLabel: string;
  avatarUrl: string | null;
  resumeUrl: string | null;
  bookingUrl: string | null;
}

export interface SocialLinkDto {
  platform: SocialLink["platform"];
  label: string;
  url: string | null;
}

export interface ProfilePayloadDto {
  profile: ProfileDto;
  socialLinks: SocialLinkDto[];
}

export function toProfileDto(profile: Profile): ProfileDto {
  return {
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
  };
}

export function toSocialLinkDto(link: SocialLink): SocialLinkDto {
  return {
    platform: link.platform,
    label: link.label,
    url: link.url,
  };
}

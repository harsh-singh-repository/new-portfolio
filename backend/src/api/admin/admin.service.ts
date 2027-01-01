import { hasControlScope } from "@/api/integrations/spotify/spotify.client";
import { getStatus as getSpotifyStatus } from "@/api/integrations/spotify/spotify.service";
import { env, githubConfigured } from "@/config/env";
import { prisma } from "@/lib/prisma";

/**
 * Dashboard read models.
 *
 * Admin-only, so these can report draft and unpublished counts that the public
 * API deliberately hides.
 */

export interface OverviewStats {
  projects: { total: number; published: number; drafts: number; featured: number };
  blogs: { total: number; published: number; drafts: number };
  components: { total: number; published: number; drafts: number };
  socialLinks: { total: number; configured: number };
  profile: { complete: boolean; missing: string[] };
}

/** Fields the public site renders but that still carry a TODO placeholder. */
function missingProfileFields(profile: {
  bio: string;
  location: string;
  email: string;
  avatarUrl: string | null;
  resumeUrl: string | null;
  bookingUrl: string | null;
}): string[] {
  const missing: string[] = [];
  const isPlaceholder = (value: string) => value.trim().startsWith("TODO");

  if (isPlaceholder(profile.bio)) missing.push("bio");
  if (isPlaceholder(profile.location)) missing.push("location");
  if (isPlaceholder(profile.email)) missing.push("email");
  if (!profile.avatarUrl) missing.push("profile image");
  if (!profile.resumeUrl) missing.push("resume");
  if (!profile.bookingUrl) missing.push("booking link");

  return missing;
}

export async function getOverview(): Promise<OverviewStats> {
  const [
    projectTotal,
    projectPublished,
    projectFeatured,
    blogTotal,
    blogPublished,
    componentTotal,
    componentPublished,
    socialTotal,
    socialConfigured,
    profile,
  ] = await prisma.$transaction([
    prisma.project.count(),
    prisma.project.count({ where: { status: "PUBLISHED" } }),
    prisma.project.count({ where: { status: "PUBLISHED", featured: true } }),
    prisma.blogPost.count(),
    prisma.blogPost.count({ where: { status: "PUBLISHED" } }),
    prisma.component.count(),
    prisma.component.count({ where: { status: "PUBLISHED" } }),
    prisma.socialLink.count(),
    prisma.socialLink.count({ where: { url: { not: null } } }),
    prisma.profile.findFirst(),
  ]);

  return {
    projects: {
      total: projectTotal,
      published: projectPublished,
      drafts: projectTotal - projectPublished,
      featured: projectFeatured,
    },
    blogs: {
      total: blogTotal,
      published: blogPublished,
      drafts: blogTotal - blogPublished,
    },
    components: {
      total: componentTotal,
      published: componentPublished,
      drafts: componentTotal - componentPublished,
    },
    socialLinks: { total: socialTotal, configured: socialConfigured },
    profile: profile
      ? {
          complete: missingProfileFields(profile).length === 0,
          missing: missingProfileFields(profile),
        }
      : { complete: false, missing: ["profile has not been created"] },
  };
}

export interface IntegrationSummary {
  provider: "GITHUB" | "SPOTIFY";
  /** Credentials are present in the environment. */
  configured: boolean;
  /** Credentials are present AND an authorized connection exists. */
  connected: boolean;
  status: string;
  accountLabel: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  /**
   * Connected, but on a grant that is missing scopes the site now uses.
   *
   * Spotify never widens an existing grant when a refresh token is exchanged,
   * so a connection made before the mini player gained transport controls keeps
   * serving reads and refuses every command. Nothing looks broken from the
   * dashboard's usual signals — `connected` is true and there is no
   * `lastError` — so it is reported explicitly.
   */
  needsReauthorization?: boolean;
}

/**
 * Integration status for the dashboard.
 *
 * Reports whether each integration is configured and connected, and never the
 * credentials themselves — not even partially masked. There is no legitimate
 * reason for a secret to travel to the browser, and a masked secret is still
 * a secret with a hint attached.
 */
export async function getIntegrations(): Promise<IntegrationSummary[]> {
  const spotify = await getSpotifyStatus();

  const githubRow = await prisma.integration.findUnique({ where: { provider: "GITHUB" } });

  return [
    {
      provider: "GITHUB",
      configured: githubConfigured,
      // GitHub uses a personal access token from the environment rather than
      // an OAuth handshake, so there is no authorization step: configured is
      // as far as this can go until Phase 8 verifies the token by calling the
      // API. `status` is derived rather than read from the row, which nothing
      // writes yet — reporting a stored "NOT_CONFIGURED" alongside
      // `connected: true` would simply be a contradiction.
      connected: githubConfigured,
      status: githubConfigured ? "CONNECTED" : "NOT_CONFIGURED",
      accountLabel: env.GITHUB_USERNAME ?? null,
      lastSyncedAt: githubRow?.lastSyncedAt?.toISOString() ?? null,
      lastError: githubRow?.lastError ?? null,
    },
    {
      provider: "SPOTIFY",
      configured: spotify.configured,
      connected: spotify.connected,
      status: spotify.status,
      accountLabel: spotify.accountLabel,
      lastSyncedAt: spotify.lastSyncedAt?.toISOString() ?? null,
      lastError: spotify.lastError,
      needsReauthorization: spotify.connected && !hasControlScope(spotify.scopes),
    },
  ];
}

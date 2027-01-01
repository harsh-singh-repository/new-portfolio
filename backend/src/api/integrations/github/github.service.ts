import {
  fetchContributionCalendar,
  fetchRepositories,
  fetchUser,
  GithubAuthError,
  GithubRateLimitError,
} from "@/api/integrations/github/github.client";
import {
  toContributionsDto,
  toProfileDto,
  toRepositoryDtos,
  type GithubContributionsDto,
  type GithubProfileDto,
  type GithubRepositoryDto,
} from "@/api/integrations/github/github.mapper";
import { env, githubConfigured } from "@/config/env";
import { logger } from "@/config/logger";
import { cache } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { isApiError } from "@/utils/api-error";

/**
 * GitHub activity.
 *
 * Every public method returns a *state* rather than throwing for the ordinary
 * failures. The homepage must survive GitHub being unreachable, rate limited
 * or misconfigured, so each of those is a value the UI renders.
 *
 * The token never leaves this process: the browser receives mapped DTOs only.
 */

const PROFILE_KEY = "github:profile";
const REPOS_KEY = "github:repositories";
const CONTRIBUTIONS_KEY = "github:contributions";

export type GithubStatus = "ready" | "not-configured" | "unavailable";

export interface GithubProfileResult {
  status: GithubStatus;
  profile: GithubProfileDto | null;
  /** Present when the failure is worth explaining in the dashboard. */
  reason?: string;
}

export interface GithubRepositoriesResult {
  status: GithubStatus;
  repositories: GithubRepositoryDto[];
  reason?: string;
}

export interface GithubContributionsResult {
  status: GithubStatus;
  contributions: GithubContributionsDto | null;
  reason?: string;
}

/** Classify a thrown error and record it against the integration row. */
async function classify(
  error: unknown,
  context: string,
): Promise<{ status: GithubStatus; reason: string }> {
  if (isApiError(error) && error.code === "NOT_CONFIGURED") {
    return { status: "not-configured", reason: error.message };
  }

  let reason: string;
  if (error instanceof GithubRateLimitError) {
    reason = error.resetAt
      ? `Rate limit exhausted. Resets at ${error.resetAt.toISOString()}.`
      : "Rate limit exhausted.";
    logger.warn({ context, resetAt: error.resetAt }, "GitHub rate limited");
  } else if (error instanceof GithubAuthError) {
    reason = error.message;
    logger.warn({ context }, error.message);
  } else {
    reason = error instanceof Error ? error.message : "Unknown GitHub failure.";
    logger.warn({ context, err: reason }, "GitHub request failed");
  }

  // Recorded for the dashboard; never surfaced on a public endpoint.
  await prisma.integration
    .updateMany({ where: { provider: "GITHUB" }, data: { lastError: reason.slice(0, 500) } })
    .catch(() => undefined);

  return { status: "unavailable", reason };
}

/**
 * How often the sync marker is allowed to hit the database.
 *
 * `lastSyncedAt` is read by the integrations dashboard, where "synced within
 * the last minute" and "synced just now" are the same answer.
 */
const SYNC_WRITE_INTERVAL_MS = 60_000;

let lastSyncWriteAt = 0;
let syncWriteInFlight = false;

/**
 * Mark a successful sync, clearing any recorded failure.
 *
 * Deliberately neither awaited nor written per call. Previously every
 * successful read upserted this row and awaited it — including reads served
 * entirely from the in-memory cache, which otherwise touch nothing. Because
 * `getActivitySummary` fans out to all three readers at once, a single
 * homepage render issued three concurrent upserts against the same row: they
 * serialize on a row lock and each costs a write transaction against a
 * database in another region, all on the response's critical path.
 *
 * Throttling collapses that to at most one write a minute, and dropping the
 * `await` takes it off the path entirely — a failed marker must not affect
 * the data that was already fetched successfully.
 */
function markSynced(): void {
  const now = Date.now();
  if (syncWriteInFlight || now - lastSyncWriteAt < SYNC_WRITE_INTERVAL_MS) return;

  lastSyncWriteAt = now;
  syncWriteInFlight = true;

  void prisma.integration
    .upsert({
      where: { provider: "GITHUB" },
      create: { provider: "GITHUB", status: "CONNECTED", lastSyncedAt: new Date() },
      update: { status: "CONNECTED", lastSyncedAt: new Date(), lastError: null },
    })
    .catch(() => undefined)
    .finally(() => {
      syncWriteInFlight = false;
    });
}

async function loadRepositories(): Promise<GithubRepositoryDto[]> {
  return toRepositoryDtos(await fetchRepositories());
}

export async function getRepositories(): Promise<GithubRepositoriesResult> {
  if (!githubConfigured) {
    return { status: "not-configured", repositories: [] };
  }

  try {
    const repositories = await cache.resolve(REPOS_KEY, env.CACHE_TTL_GITHUB, loadRepositories, {
      staleOnError: true,
    });
    markSynced();
    return { status: "ready", repositories };
  } catch (error) {
    const { status, reason } = await classify(error, "repositories");
    return { status, repositories: [], reason };
  }
}

export async function getProfile(): Promise<GithubProfileResult> {
  if (!githubConfigured) {
    return { status: "not-configured", profile: null };
  }

  try {
    const profile = await cache.resolve(
      PROFILE_KEY,
      env.CACHE_TTL_GITHUB,
      async () => {
        // Star totals come from the repository list, so both are loaded
        // together; the repository call is cached independently and usually
        // already warm.
        const [user, repositories] = await Promise.all([
          fetchUser(),
          cache.resolve(REPOS_KEY, env.CACHE_TTL_GITHUB, loadRepositories),
        ]);
        return toProfileDto(user, repositories);
      },
      { staleOnError: true },
    );

    markSynced();
    return { status: "ready", profile };
  } catch (error) {
    const { status, reason } = await classify(error, "profile");
    return { status, profile: null, reason };
  }
}

export async function getContributions(): Promise<GithubContributionsResult> {
  if (!githubConfigured) {
    return { status: "not-configured", contributions: null };
  }

  try {
    const contributions = await cache.resolve(
      CONTRIBUTIONS_KEY,
      env.CACHE_TTL_GITHUB,
      async () => {
        const response = await fetchContributionCalendar();

        // GraphQL reports failures in a 200 body, so a non-empty `errors`
        // array has to be treated as a thrown failure explicitly.
        if (response.errors?.length) {
          const message = response.errors.map((e) => e.message).join("; ");
          throw new GithubAuthError(
            `GitHub GraphQL returned an error: ${message}. The contribution calendar requires a classic token with read:user.`,
          );
        }

        const calendar = toContributionsDto(response);
        if (!calendar) {
          throw new GithubAuthError(
            "GitHub returned no contribution calendar for this user. Check GITHUB_USERNAME.",
          );
        }
        return calendar;
      },
      { staleOnError: true },
    );

    markSynced();
    return { status: "ready", contributions };
  } catch (error) {
    const { status, reason } = await classify(error, "contributions");
    return { status, contributions: null, reason };
  }
}

/** Everything the homepage needs, in one round trip. */
export async function getActivitySummary(): Promise<{
  status: GithubStatus;
  profile: GithubProfileDto | null;
  contributions: GithubContributionsDto | null;
  repositories: GithubRepositoryDto[];
  reason?: string;
}> {
  const [profile, contributions, repositories] = await Promise.all([
    getProfile(),
    getContributions(),
    getRepositories(),
  ]);

  // The calendar frequently needs a different token to the REST calls, so the
  // summary is "ready" when any part succeeded. Reporting the whole section
  // unavailable because one of three failed would hide data we actually have.
  const status: GithubStatus =
    profile.status === "ready" ||
    contributions.status === "ready" ||
    repositories.status === "ready"
      ? "ready"
      : profile.status === "not-configured"
        ? "not-configured"
        : "unavailable";

  return {
    status,
    profile: profile.profile,
    contributions: contributions.contributions,
    repositories: repositories.repositories,
    ...(contributions.reason ? { reason: contributions.reason } : {}),
  };
}

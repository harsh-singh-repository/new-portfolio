import { request } from "@/lib/api-client";
import { serverFetchOptional } from "@/lib/server-api";
import type { GithubContributions, GithubProfile, GithubRepository } from "@/types/content";

/**
 * GitHub activity.
 *
 * Proxied entirely through the backend: the token stays server-side, the
 * upstream rate limit is shared across all visitors rather than consumed per
 * visitor, and the browser only ever sees mapped DTOs.
 */

export type GithubStatus = "ready" | "not-configured" | "unavailable";

export interface GithubSummary {
  status: GithubStatus;
  profile: GithubProfile | null;
  contributions: GithubContributions | null;
  repositories: GithubRepository[];
}

export function fetchGithubSummary(): Promise<GithubSummary> {
  return request<GithubSummary>({ url: "/integrations/github/summary", method: "GET" });
}

export function fetchGithubRepositories(limit?: number): Promise<{
  status: GithubStatus;
  repositories: GithubRepository[];
}> {
  return request<{ status: GithubStatus; repositories: GithubRepository[] }>({
    url: "/integrations/github/repositories",
    method: "GET",
    ...(limit ? { params: { limit } } : {}),
  });
}

/**
 * Server read for the initial render.
 *
 * Cached briefly rather than `no-store`: unlike the editable content, this
 * is third-party data that changes slowly, and the backend already caches it
 * to protect GitHub's rate limit. A short window here simply avoids a second
 * hop on every page view.
 */
export async function fetchGithubSummaryOnServer(): Promise<GithubSummary> {
  const result = await serverFetchOptional<GithubSummary>("/integrations/github/summary", {
    revalidate: 300,
  });

  return result ?? { status: "unavailable", profile: null, contributions: null, repositories: [] };
}

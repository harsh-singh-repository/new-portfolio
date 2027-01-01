import type {
  GithubGraphQlResponse,
  GithubRestRepo,
  GithubRestUser,
} from "@/api/integrations/github/github.types";
import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { ApiError } from "@/utils/api-error";

/**
 * Raw HTTP against the GitHub API.
 *
 * The only module that knows GitHub's URLs and wire format. It owns no
 * caching policy; the service above decides when to call it.
 */

const REST_BASE = "https://api.github.com";
const GRAPHQL_URL = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 10_000;

/** Raised when the rate limit is exhausted. */
export class GithubRateLimitError extends Error {
  constructor(
    readonly resetAt: Date | null,
    message = "GitHub rate limit exceeded.",
  ) {
    super(message);
    this.name = "GithubRateLimitError";
  }
}

/** Raised when the token is rejected or lacks the required scope. */
export class GithubAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GithubAuthError";
  }
}

function credentials(): { username: string; token: string } {
  const { GITHUB_USERNAME, GITHUB_TOKEN } = env;

  if (!GITHUB_USERNAME || !GITHUB_TOKEN) {
    throw ApiError.notConfigured(
      "GitHub is not configured. Set GITHUB_USERNAME and GITHUB_TOKEN in backend/.env.",
    );
  }

  return { username: GITHUB_USERNAME, token: GITHUB_TOKEN };
}

async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Conditional-request cache.
 *
 * GitHub returns an `ETag` with every response; sending it back as
 * `If-None-Match` yields a 304 that does **not** count against the rate
 * limit. That matters more than the bandwidth saved: it is the difference
 * between a periodic refresh costing a request every time and costing almost
 * nothing when the data has not changed.
 */
const etagCache = new Map<string, { etag: string; body: unknown }>();

interface RestResult<T> {
  data: T;
  /** True when the response was served from the ETag cache. */
  notModified: boolean;
}

function readRateLimit(response: Response): { remaining: number | null; resetAt: Date | null } {
  const remainingHeader = response.headers.get("x-ratelimit-remaining");
  const resetHeader = response.headers.get("x-ratelimit-reset");

  return {
    remaining: remainingHeader === null ? null : Number(remainingHeader),
    resetAt: resetHeader === null ? null : new Date(Number(resetHeader) * 1000),
  };
}

async function restRequest<T>(path: string): Promise<RestResult<T>> {
  const { token } = credentials();
  const cached = etagCache.get(path);

  const response = await withTimeout((signal) =>
    fetch(`${REST_BASE}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        // GitHub asks for an identifying agent and rejects requests without.
        "User-Agent": "hks-portfolio",
        ...(cached ? { "If-None-Match": cached.etag } : {}),
      },
      signal,
    }),
  );

  const { remaining, resetAt } = readRateLimit(response);

  if (response.status === 304 && cached) {
    return { data: cached.body as T, notModified: true };
  }

  if (response.status === 401) {
    throw new GithubAuthError("GitHub rejected the token. Check GITHUB_TOKEN.");
  }

  // GitHub signals an exhausted limit with 403 (classic) or 429, and in both
  // cases `remaining` is 0 — the status alone is ambiguous with a plain
  // permission error, so check both.
  if ((response.status === 403 || response.status === 429) && remaining === 0) {
    logger.warn({ path, resetAt }, "GitHub rate limit exhausted");
    throw new GithubRateLimitError(resetAt);
  }

  if (response.status === 403) {
    throw new GithubAuthError("GitHub refused the request. The token may lack the required scope.");
  }

  if (response.status === 404) {
    throw ApiError.notFound(`GitHub returned 404 for ${path}.`);
  }

  if (!response.ok) {
    throw ApiError.badGateway(`GitHub request to ${path} failed with HTTP ${response.status}.`);
  }

  const body: unknown = await response.json();
  const etag = response.headers.get("etag");
  if (etag) etagCache.set(path, { etag, body });

  if (remaining !== null && remaining < 50) {
    logger.warn({ remaining, resetAt }, "GitHub rate limit is running low");
  }

  return { data: body as T, notModified: false };
}

export async function fetchUser(): Promise<GithubRestUser> {
  const { username } = credentials();
  const { data } = await restRequest<GithubRestUser>(`/users/${username}`);
  return data;
}

/**
 * Public repositories, newest activity first.
 *
 * 100 is the API's page maximum. A single page is deliberate: a portfolio
 * shows a handful of repositories, and paginating to collect hundreds only to
 * discard all but the top few would spend rate limit for nothing.
 */
export async function fetchRepositories(): Promise<GithubRestRepo[]> {
  const { username } = credentials();
  const { data } = await restRequest<GithubRestRepo[]>(
    `/users/${username}/repos?per_page=100&sort=pushed&type=owner`,
  );
  return Array.isArray(data) ? data : [];
}

const CONTRIBUTIONS_QUERY = `
  query Contributions($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

/**
 * Contribution calendar.
 *
 * GraphQL only — the REST API does not expose the calendar at all, which is
 * why this integration needs both. Note that the GraphQL endpoint requires a
 * **classic** token with `read:user`; fine-grained tokens are commonly
 * rejected here even when they work fine for REST.
 */
export async function fetchContributionCalendar(): Promise<GithubGraphQlResponse> {
  const { username, token } = credentials();

  const response = await withTimeout((signal) =>
    fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "hks-portfolio",
      },
      body: JSON.stringify({ query: CONTRIBUTIONS_QUERY, variables: { login: username } }),
      signal,
    }),
  );

  const { remaining, resetAt } = readRateLimit(response);

  if (response.status === 401) {
    throw new GithubAuthError(
      "GitHub rejected the token for GraphQL. The contribution calendar needs a classic token with read:user.",
    );
  }

  if ((response.status === 403 || response.status === 429) && remaining === 0) {
    throw new GithubRateLimitError(resetAt);
  }

  if (!response.ok) {
    throw ApiError.badGateway(`GitHub GraphQL failed with HTTP ${response.status}.`);
  }

  return (await response.json()) as GithubGraphQlResponse;
}

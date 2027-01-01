import { resolveApiBaseUrl } from "@/lib/env";
import { ApiError, isApiErrorBody } from "@/lib/api-error";
import type { ApiResponse, ApiSuccess, PaginationMeta } from "@/types/api";

/**
 * Server-side data access for Server Components and route handlers.
 *
 * Uses the native `fetch` rather than Axios so Next.js can apply its own
 * request deduplication and revalidation. Browser traffic goes through
 * `@/lib/api-client` instead.
 */

export interface ServerFetchOptions {
  /** Seconds before the cached response is considered stale. */
  revalidate?: number | false;
  /** Cache tags for targeted revalidation after admin mutations. */
  tags?: string[];
  /** Forward the incoming admin session cookie for authenticated reads. */
  cookie?: string;
  /**
   * Bypass the cache entirely.
   *
   * Required for anything per-session: a cached `/auth/me` would hand one
   * admin's identity to the next request that happened to match the key.
   */
  noStore?: boolean;
  signal?: AbortSignal;
}

/**
 * Core reader. Returns the whole success envelope rather than just `data`.
 *
 * List endpoints carry their `total`/`totalPages` in `meta`, which callers need
 * in order to request the remaining pages in parallel instead of discovering
 * the end of the listing by walking until a page comes back short.
 */
async function serverFetchEnvelope<TData>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<ApiSuccess<TData>> {
  const { revalidate = 60, tags, cookie, noStore, signal } = options;
  const url = `${resolveApiBaseUrl()}/api${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(noStore
        ? { cache: "no-store" as const }
        : { next: { revalidate, ...(tags ? { tags } : {}) } }),
      ...(signal ? { signal } : {}),
    });
  } catch {
    throw ApiError.network(`Could not reach the API at ${url}.`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError({
      message: "The API returned a malformed response.",
      code: "INVALID_RESPONSE",
      status: response.status,
    });
  }

  if (isApiErrorBody(body)) {
    throw new ApiError({
      message: body.error.message,
      code: body.error.code,
      status: response.status,
      details: body.error.details,
    });
  }

  if (!response.ok) {
    throw new ApiError({
      message: `Request to ${path} failed.`,
      code: "HTTP_ERROR",
      status: response.status,
    });
  }

  const envelope = body as ApiResponse<TData>;
  if (!envelope.success) {
    throw new ApiError({
      message: envelope.error.message,
      code: envelope.error.code,
      status: response.status,
    });
  }

  return envelope;
}

export async function serverFetch<TData>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<TData> {
  const envelope = await serverFetchEnvelope<TData>(path, options);
  return envelope.data;
}

/** A single page of a listing, with the pagination metadata kept. */
export interface ServerPage<TItem> {
  items: TItem[];
  meta?: PaginationMeta;
}

/**
 * Page reader for the exhaustive listing helpers.
 *
 * Resolves to an empty page instead of throwing, matching `serverFetchOptional`
 * — an index page renders what it has rather than failing outright.
 */
export async function serverFetchPageOptional<TItem>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<ServerPage<TItem>> {
  try {
    const envelope = await serverFetchEnvelope<TItem[]>(path, options);
    return { items: envelope.data, ...(envelope.meta ? { meta: envelope.meta } : {}) };
  } catch {
    return { items: [] };
  }
}

/**
 * Variant that resolves to `null` instead of throwing.
 *
 * Used for optional homepage sections (GitHub, Spotify, profile) so a failing
 * integration degrades to a fallback card rather than taking down the page.
 */
export async function serverFetchOptional<TData>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<TData | null> {
  try {
    return await serverFetch<TData>(path, options);
  } catch {
    return null;
  }
}

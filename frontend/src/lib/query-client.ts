import { QueryClient, defaultShouldDehydrateQuery, isServer } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-error";

/**
 * Default retry policy: never retry a request the server already rejected as
 * invalid, unauthorized or missing — retrying cannot change the outcome and
 * only delays the error state.
 */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.isClientError) return false;
  return failureCount < 2;
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A non-zero stale time is required for SSR hydration to be useful:
        // with `staleTime: 0` the client refetches everything immediately on
        // mount, throwing away the server-rendered data.
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: false,
      },
      dehydrate: {
        // Also ship still-pending queries to the client so streamed SSR can
        // hand off in-flight requests instead of restarting them.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === "pending",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * One client per server request, one shared client per browser tab.
 *
 * Creating a new client on the server avoids leaking one user's cache into
 * another's request; reusing it in the browser avoids blowing the cache away
 * on every suspense-driven re-render.
 */
export function getQueryClient(): QueryClient {
  if (isServer) {
    return makeQueryClient();
  }
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

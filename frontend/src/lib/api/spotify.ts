import { request } from "@/lib/api-client";
import { serverFetchOptional } from "@/lib/server-api";
import type { SpotifyTrack } from "@/types/content";

/**
 * Spotify data access.
 *
 * The backend resolves "live track, otherwise most recent" server-side, so the
 * client makes a single request regardless of playback state — and no Spotify
 * credential ever reaches the browser.
 */

export type SpotifyActivityStatus = "ready" | "not-configured" | "unavailable";

export interface SpotifyNowPlayingResponse {
  status: SpotifyActivityStatus;
  track: SpotifyTrack | null;
}

export interface SpotifyRecentResponse {
  status: SpotifyActivityStatus;
  tracks: SpotifyTrack[];
}

/** Browser fetch, used by the TanStack Query hooks. */
export function fetchNowPlaying(): Promise<SpotifyNowPlayingResponse> {
  return request<SpotifyNowPlayingResponse>({
    url: "/integrations/spotify/now-playing",
    method: "GET",
  });
}

export function fetchRecentlyPlayed(limit = 5): Promise<SpotifyRecentResponse> {
  return request<SpotifyRecentResponse>({
    url: "/integrations/spotify/recently-played",
    method: "GET",
    params: { limit },
  });
}

/**
 * Server-side fetch for the initial render.
 *
 * Resolves to an `unavailable` state rather than throwing, so a Spotify
 * outage can never prevent the homepage from rendering.
 */
export async function fetchNowPlayingOnServer(): Promise<SpotifyNowPlayingResponse> {
  const result = await serverFetchOptional<SpotifyNowPlayingResponse>(
    "/integrations/spotify/now-playing",
    // Matches the backend's own now-playing TTL; a longer value here would
    // make the widget lag behind the track that is actually playing.
    { revalidate: 20 },
  );

  return result ?? { status: "unavailable", track: null };
}

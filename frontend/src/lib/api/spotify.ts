import { request } from "@/lib/api-client";
import { serverFetchOptional } from "@/lib/server-api";
import type {
  SpotifyAllowedActions,
  SpotifyControlReason,
  SpotifyDevice,
  SpotifyTrack,
} from "@/types/content";

/**
 * Spotify data access.
 *
 * The backend resolves "live track, otherwise most recent" server-side, so the
 * client makes a single request regardless of playback state — and no Spotify
 * credential ever reaches the browser. That holds for the player too: the
 * transport posts an *action*, never a token, and the access token stays on the
 * server for every call.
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

/** Live player state, including whether this visitor may drive it. */
export interface SpotifyPlayerResponse {
  status: SpotifyActivityStatus;
  /** True when a Spotify device has an open playback session. */
  active: boolean;
  isPlaying: boolean;
  /**
   * Position as of the moment the response was produced — the backend has
   * already corrected for how long its snapshot sat in cache, so the client can
   * interpolate forward from receipt without drifting behind.
   */
  progressMs: number | null;
  durationMs: number | null;
  track: SpotifyTrack | null;
  device: SpotifyDevice | null;
  shuffle: boolean;
  repeat: "off" | "track" | "context";
  allowed: SpotifyAllowedActions;
  canControl: boolean;
  controlReason: SpotifyControlReason;
}

export type SpotifyPlaybackAction = "play" | "pause" | "next" | "previous" | "seek";

export interface SpotifyPlaybackCommand {
  action: SpotifyPlaybackAction;
  /** Required for `seek`, ignored otherwise. */
  positionMs?: number;
  /** Optional override; omitted, Spotify targets the active device. */
  deviceId?: string;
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
 * Live player state.
 *
 * Browser-only, and deliberately so: the response depends on the caller's
 * session (`canControl`), which means it cannot be shared by a cache, and
 * server-rendering it would make the whole homepage dynamic for a widget the
 * initial `now-playing` read already paints.
 */
export function fetchPlayer(): Promise<SpotifyPlayerResponse> {
  return request<SpotifyPlayerResponse>({
    url: "/integrations/spotify/player",
    method: "GET",
  });
}

/**
 * Send one transport command.
 *
 * The action is a path segment the backend validates against an allowlist, so
 * nothing from here is trusted as a URL fragment upstream.
 */
export function sendPlaybackCommand({
  action,
  positionMs,
  deviceId,
}: SpotifyPlaybackCommand): Promise<{ action: SpotifyPlaybackAction }> {
  return request<{ action: SpotifyPlaybackAction }>({
    url: `/integrations/spotify/player/${action}`,
    method: "POST",
    data: {
      ...(positionMs !== undefined ? { positionMs: Math.round(positionMs) } : {}),
      ...(deviceId !== undefined ? { deviceId } : {}),
    },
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

import { randomBytes } from "node:crypto";

import {
  buildAuthorizeUrl,
  exchangeCodeForTokens,
  fetchCurrentlyPlaying,
  fetchRecentlyPlayed,
  fetchUserProfile,
  SpotifyAuthError,
  SpotifyRateLimitError,
} from "@/api/integrations/spotify/spotify.client";
import { toSpotifyTrackDto, type SpotifyTrackDto } from "@/api/integrations/spotify/spotify.mapper";
import {
  getConnectionState,
  getValidAccessToken,
  markError,
  storeTokens,
  type SpotifyConnectionState,
} from "@/api/integrations/spotify/spotify.tokens";
import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { cache } from "@/lib/cache";
import { ApiError, isApiError } from "@/utils/api-error";

/**
 * Spotify activity.
 *
 * Every public method returns a *state*, never throws for the ordinary cases.
 * The homepage must survive Spotify being unreachable, unauthorized, rate
 * limited or simply idle, so each of those is a value the UI renders rather
 * than an error that breaks the page.
 */

const NOW_PLAYING_KEY = "spotify:now-playing";
const RECENT_KEY = "spotify:recently-played";

export type SpotifyActivityStatus = "ready" | "not-configured" | "unavailable";

export interface SpotifyActivityResult {
  status: SpotifyActivityStatus;
  track: SpotifyTrackDto | null;
}

export interface SpotifyRecentResult {
  status: SpotifyActivityStatus;
  tracks: SpotifyTrackDto[];
}

/**
 * Translate a thrown error into a status.
 *
 * `not-configured` means "nothing will work until Harsh acts"; `unavailable`
 * means "this is transient, try again shortly". The frontend words its
 * fallback differently for each.
 */
function classify(error: unknown, context: string): SpotifyActivityStatus {
  if (isApiError(error) && error.code === "NOT_CONFIGURED") {
    return "not-configured";
  }

  if (error instanceof SpotifyRateLimitError) {
    logger.warn({ context, retryAfter: error.retryAfterSeconds }, "Spotify rate limited");
    return "unavailable";
  }

  logger.warn(
    { context, err: error instanceof Error ? error.message : error },
    "Spotify request failed",
  );
  return "unavailable";
}

/** Fetch the live track, or null when nothing is playing. */
async function loadNowPlaying(): Promise<SpotifyTrackDto | null> {
  const accessToken = await getValidAccessToken();
  const payload = await fetchCurrentlyPlaying(accessToken);

  // 204 (null payload) or an ad break both mean "no track right now".
  if (!payload?.item) return null;

  // Podcast episodes come back with a different shape; the widget is for music.
  if (payload.item.type && payload.item.type !== "track") return null;

  return toSpotifyTrackDto(payload.item, {
    isPlaying: payload.is_playing ?? false,
    progressMs: payload.progress_ms ?? null,
  });
}

async function loadRecentlyPlayed(limit: number): Promise<SpotifyTrackDto[]> {
  const accessToken = await getValidAccessToken();
  const payload = await fetchRecentlyPlayed(accessToken, limit);

  return (payload?.items ?? [])
    .map((item) =>
      toSpotifyTrackDto(item.track, {
        isPlaying: false,
        ...(item.played_at ? { playedAt: item.played_at } : {}),
      }),
    )
    .filter((track): track is SpotifyTrackDto => track !== null);
}

/**
 * What Harsh is listening to, or last listened to.
 *
 * The brief's requirement — show the live track, otherwise the most recent —
 * is resolved here rather than in the browser, so the client makes one request
 * regardless of playback state.
 */
export async function getNowPlaying(): Promise<SpotifyActivityResult> {
  try {
    const track = await cache.resolve(
      NOW_PLAYING_KEY,
      env.CACHE_TTL_SPOTIFY_NOW_PLAYING,
      loadNowPlaying,
      // Keep showing the last known track through a brief upstream blip.
      { staleOnError: true },
    );

    if (track) {
      return { status: "ready", track };
    }

    // Nothing playing — fall back to history, on its own longer TTL.
    const recent = await cache.resolve(
      `${RECENT_KEY}:1`,
      env.CACHE_TTL_SPOTIFY_RECENT,
      () => loadRecentlyPlayed(1),
      { staleOnError: true },
    );

    return { status: "ready", track: recent[0] ?? null };
  } catch (error) {
    if (!isApiError(error) || error.code !== "NOT_CONFIGURED") {
      await markError(error instanceof Error ? error.message : "Unknown Spotify failure").catch(
        () => undefined,
      );
    }
    return { status: classify(error, "now-playing"), track: null };
  }
}

export async function getRecentlyPlayed(limit: number): Promise<SpotifyRecentResult> {
  try {
    const tracks = await cache.resolve(
      `${RECENT_KEY}:${limit}`,
      env.CACHE_TTL_SPOTIFY_RECENT,
      () => loadRecentlyPlayed(limit),
      { staleOnError: true },
    );
    return { status: "ready", tracks };
  } catch (error) {
    return { status: classify(error, "recently-played"), tracks: [] };
  }
}

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

/**
 * Opaque CSRF state for the OAuth round trip.
 *
 * The value is also set as a short-lived cookie and compared on return, so a
 * callback that did not originate from our authorize redirect is rejected.
 */
export function createAuthorizationState(): { state: string; url: string } {
  const state = randomBytes(24).toString("base64url");
  return { state, url: buildAuthorizeUrl(state) };
}

export interface CallbackResult {
  accountLabel: string | null;
}

/** Complete the OAuth flow and persist the tokens. */
export async function completeAuthorization(code: string): Promise<CallbackResult> {
  let tokens;
  try {
    tokens = await exchangeCodeForTokens(code);

    // Confirms the exchange succeeded without printing the credential. The
    // raw token must never be logged: the logger's redaction rules do not
    // cover a direct console call, logs are routinely shipped to third-party
    // aggregators, and a plaintext token there defeats the whole point of
    // encrypting it at rest.
    logger.debug(
      {
        tokenLength: tokens.access_token.length,
        expiresIn: tokens.expires_in,
        scope: tokens.scope,
        receivedRefreshToken: Boolean(tokens.refresh_token),
      },
      "Exchanged Spotify authorization code for tokens",
    );
  } catch (error) {
    if (error instanceof SpotifyAuthError) {
      throw ApiError.badRequest(
        `Spotify rejected the authorization code: ${error.message}. Start the flow again.`,
      );
    }
    throw error;
  }

  // Label the connection so the dashboard can show which account is linked.
  // A failure here must not lose the tokens we just obtained.
  let accountLabel: string | null = null;
  try {
    const profile = await fetchUserProfile(tokens.access_token);
    accountLabel = profile?.display_name ?? profile?.id ?? null;
  } catch (error) {
    // 403 = Spotify refuses this account, so don't save the connection
    if (error instanceof Error && error.message.includes("(403)")) {
      throw ApiError.badRequest(error.message);
    }
    logger.warn("Could not read the Spotify profile; storing tokens without an account label");
  }

  await storeTokens(tokens, { accountLabel });

  // Previous "not connected" responses must not outlive the connection.
  cache.invalidate("spotify:", { prefix: true });

  logger.info({ accountLabel }, "Spotify integration connected");
  return { accountLabel };
}

export async function getStatus(): Promise<SpotifyConnectionState & { configured: boolean }> {
  const state = await getConnectionState();
  return {
    ...state,
    configured: Boolean(
      env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET && env.SPOTIFY_REDIRECT_URI,
    ),
  };
}

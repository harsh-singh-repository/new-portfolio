import type {
  SpotifyCurrentlyPlaying,
  SpotifyRecentlyPlayed,
  SpotifyTokenResponse,
  SpotifyUserProfile,
} from "@/api/integrations/spotify/spotify.types";
import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { ApiError } from "@/utils/api-error";

/**
 * Raw HTTP against the Spotify Web API.
 *
 * This is the only module that knows Spotify's URLs and wire format. It owns
 * no state and no caching; the service layer above decides when to call it.
 */

const ACCOUNTS_BASE = "https://accounts.spotify.com";
const API_BASE = "https://api.spotify.com/v1";

/** Scopes needed for the two widgets. Nothing broader is requested. */
export const SPOTIFY_SCOPES = ["user-read-currently-playing", "user-read-recently-played"];

const REQUEST_TIMEOUT_MS = 8_000;

/** Raised when Spotify asks us to back off. */
export class SpotifyRateLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`Spotify rate limited the request. Retry after ${retryAfterSeconds}s.`);
    this.name = "SpotifyRateLimitError";
  }
}

/** Raised when the token is rejected and re-authorization is required. */
export class SpotifyAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpotifyAuthError";
  }
}

function credentials(): { clientId: string; clientSecret: string; redirectUri: string } {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI } = env;

  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REDIRECT_URI) {
    throw ApiError.notConfigured(
      "Spotify is not configured. Set SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REDIRECT_URI in backend/.env.",
    );
  }

  return {
    clientId: SPOTIFY_CLIENT_ID,
    clientSecret: SPOTIFY_CLIENT_SECRET,
    redirectUri: SPOTIFY_REDIRECT_URI,
  };
}

/** HTTP Basic header used by the token endpoints. */
function basicAuthHeader(): string {
  const { clientId, clientSecret } = credentials();
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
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

/** The authorization URL the browser is sent to. */
export function buildAuthorizeUrl(state: string): string {
  const { clientId, redirectUri } = credentials();

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: SPOTIFY_SCOPES.join(" "),
    state,
    // Force the consent screen so re-authorizing with a different account is
    // possible without first signing out of Spotify in the browser.
    show_dialog: "true",
  });

  return `${ACCOUNTS_BASE}/authorize?${params.toString()}`;
}

async function requestToken(body: URLSearchParams): Promise<SpotifyTokenResponse> {
  const response = await withTimeout((signal) =>
    fetch(`${ACCOUNTS_BASE}/api/token`, {
      method: "POST",
      headers: {
        Authorization: basicAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      signal,
    }),
  );

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "error_description" in payload
        ? String(payload.error_description)
        : `HTTP ${response.status}`;

    if (response.status === 400 || response.status === 401) {
      throw new SpotifyAuthError(detail);
    }

    throw ApiError.badGateway(`Spotify token request failed: ${detail}`);
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    !("access_token" in payload) ||
    typeof payload.access_token !== "string" ||
    !("expires_in" in payload) ||
    typeof payload.expires_in !== "number"
  ) {
    throw ApiError.badGateway("Spotify returned an invalid token response");
  }

  return payload as SpotifyTokenResponse;
}

/** Exchange an authorization code for tokens. Used once, at the callback. */
export function exchangeCodeForTokens(code: string): Promise<SpotifyTokenResponse> {
  const { redirectUri } = credentials();
  return requestToken(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  );
}

/** Trade the long-lived refresh token for a fresh access token. */
export function refreshAccessToken(refreshToken: string): Promise<SpotifyTokenResponse> {
  return requestToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  );
}

/**
 * Authenticated GET against the Web API.
 *
 * Returns `null` for 204, which Spotify uses to mean "nothing is playing" —
 * a normal state, not an error.
 */
async function apiGet<T>(path: string, accessToken: string): Promise<T | null> {
  const response = await withTimeout((signal) =>
    fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    }),
  );

  if (response.status === 204 || response.status === 202) {
    return null;
  }

  if (response.status === 401) {
    throw new SpotifyAuthError("Spotify rejected the access token.");
  }

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after") ?? "5");
    logger.warn({ retryAfter, path }, "Spotify rate limit hit");
    throw new SpotifyRateLimitError(Number.isFinite(retryAfter) ? retryAfter : 5);
  }

  if (!response.ok) {
    const errorBody = await response.text();

    logger.error(
      {
        path,
        status: response.status,
        response: errorBody,
      },
      "Spotify API request failed",
    );

    logger.info(
      { redirectUri: process.env.SPOTIFY_REDIRECT_URI },
      "Spotify redirect URI configuration",
    );

    throw ApiError.badGateway(
      `Spotify API failed (${response.status}): ${errorBody.slice(0, 500)}`,
    );
  }

  // A 200 with an unparseable body is treated as "nothing to show" rather
  // than an error, since every caller has a fallback.
  return (await response.json().catch(() => null)) as T | null;
}

export function fetchCurrentlyPlaying(
  accessToken: string,
): Promise<SpotifyCurrentlyPlaying | null> {
  return apiGet<SpotifyCurrentlyPlaying>("/me/player/currently-playing", accessToken);
}

export function fetchRecentlyPlayed(
  accessToken: string,
  limit: number,
): Promise<SpotifyRecentlyPlayed | null> {
  return apiGet<SpotifyRecentlyPlayed>(`/me/player/recently-played?limit=${limit}`, accessToken);
}

/** Used once after authorization, to label the connected account. */
export function fetchUserProfile(accessToken: string): Promise<SpotifyUserProfile | null> {
  return apiGet<SpotifyUserProfile>("/me", accessToken);
}

import type {
  SpotifyCurrentlyPlaying,
  SpotifyDevicesResponse,
  SpotifyPlaybackState,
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

/** Read-only scopes. Enough to render the player without controlling it. */
export const SPOTIFY_READ_SCOPES = [
  "user-read-currently-playing",
  "user-read-playback-state",
  "user-read-recently-played",
];

/**
 * The one scope that can change what is playing.
 *
 * Kept separate so `hasControlScope` can tell a grant that predates the mini
 * player from one that can actually drive it: Spotify does not widen an
 * existing grant on refresh, so an older refresh token keeps working for reads
 * and 403s on every control call until the flow is run again.
 */
export const SPOTIFY_CONTROL_SCOPES = ["user-modify-playback-state"];

/**
 * Scopes requested at authorization.
 *
 * `streaming` is deliberately absent. It exists for the Web Playback SDK,
 * which turns the *visitor's* browser into a playback device streaming from
 * the connected account — wrong for a portfolio, where the point is to show
 * and steer the music already playing on Harsh's own device. Controlling an
 * existing device needs only the Web API, so requesting `streaming` would buy
 * nothing and ask for more than is used.
 */
export const SPOTIFY_SCOPES = [...SPOTIFY_READ_SCOPES, ...SPOTIFY_CONTROL_SCOPES];

/** Whether a stored grant covers the playback-control endpoints. */
export function hasControlScope(granted: readonly string[]): boolean {
  return SPOTIFY_CONTROL_SCOPES.every((scope) => granted.includes(scope));
}

/**
 * Whether a stored grant can read the *full* player state.
 *
 * `GET /me/player` needs `user-read-playback-state` specifically — the older
 * `user-read-currently-playing` only unlocks `/me/player/currently-playing`.
 * Calling the former without the former scope does not degrade politely:
 * Spotify answers 401, which is indistinguishable from a dead token unless the
 * grant is checked first. So it is checked first, and the player falls back to
 * the narrower endpoint instead of reporting an outage that is not happening.
 */
export function hasPlaybackStateScope(granted: readonly string[]): boolean {
  return granted.includes("user-read-playback-state");
}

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

/**
 * Raised when a control call has nowhere to go.
 *
 * Spotify answers 404 `NO_ACTIVE_DEVICE` when the account has no device with
 * an open session — the normal state when Spotify is simply closed. It is not
 * a failure, so the UI asks the listener to open Spotify rather than showing
 * an error.
 */
export class SpotifyNoActiveDeviceError extends Error {
  constructor(message = "No active Spotify device.") {
    super(message);
    this.name = "SpotifyNoActiveDeviceError";
  }
}

/**
 * Raised when Spotify understands the request and refuses it.
 *
 * Almost always one of: the account is not Premium (the control endpoints are
 * Premium-only), the device is restricted, or the action is disallowed in the
 * current context such as skipping during an ad.
 */
export class SpotifyRestrictedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpotifyRestrictedError";
  }
}

/** Spotify nests the human-readable cause under `error.reason` / `error.message`. */
function describeError(body: string, status: number): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      const inner: unknown = parsed.error;
      if (inner && typeof inner === "object") {
        const reason = "reason" in inner ? String(inner.reason) : null;
        const message = "message" in inner ? String(inner.message) : null;
        if (reason && message) return `${message} (${reason})`;
        if (message) return message;
        if (reason) return reason;
      }
    }
  } catch {
    // Non-JSON body; fall through to the status line.
  }

  return body.trim() ? body.slice(0, 200) : `HTTP ${status}`;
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

/**
 * Authenticated state-changing call against the player endpoints.
 *
 * These return 204 with no body on success. Every documented failure is
 * translated into a distinct error class here, because each one means something
 * different to the UI: re-authorize, open Spotify, or "Spotify said no".
 */
async function apiSend(
  path: string,
  accessToken: string,
  method: "PUT" | "POST",
  body?: unknown,
): Promise<void> {
  const response = await withTimeout((signal) =>
    fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      // Spotify rejects a PUT with no body on some endpoints unless the header
      // is absent entirely, so the body is only attached when there is one.
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    }),
  );

  // 204 is the documented success; 200 and 202 are accepted defensively.
  if (response.ok) return;

  if (response.status === 401) {
    throw new SpotifyAuthError("Spotify rejected the access token.");
  }

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after") ?? "5");
    logger.warn({ retryAfter, path }, "Spotify rate limit hit");
    throw new SpotifyRateLimitError(Number.isFinite(retryAfter) ? retryAfter : 5);
  }

  const detail = describeError(await response.text(), response.status);

  if (response.status === 404) {
    throw new SpotifyNoActiveDeviceError(detail);
  }

  if (response.status === 403) {
    throw new SpotifyRestrictedError(detail);
  }

  logger.error({ path, method, status: response.status, detail }, "Spotify command failed");
  throw ApiError.badGateway(`Spotify rejected the command (${response.status}): ${detail}`);
}

/** `device_id` is optional everywhere: omitted, Spotify uses the active one. */
function deviceQuery(deviceId?: string): string {
  return deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
}

export function fetchCurrentlyPlaying(
  accessToken: string,
): Promise<SpotifyCurrentlyPlaying | null> {
  return apiGet<SpotifyCurrentlyPlaying>("/me/player/currently-playing", accessToken);
}

/**
 * Full player state, including the device and allowed actions.
 *
 * Returns `null` for 204, which here means the account has no device with an
 * active session — Spotify is closed, not broken.
 */
export function fetchPlaybackState(accessToken: string): Promise<SpotifyPlaybackState | null> {
  return apiGet<SpotifyPlaybackState>("/me/player", accessToken);
}

/** Devices Spotify knows about, active or not. Used to find a resume target. */
export function fetchDevices(accessToken: string): Promise<SpotifyDevicesResponse | null> {
  return apiGet<SpotifyDevicesResponse>("/me/player/devices", accessToken);
}

export function playbackResume(accessToken: string, deviceId?: string): Promise<void> {
  return apiSend(`/me/player/play${deviceQuery(deviceId)}`, accessToken, "PUT");
}

export function playbackPause(accessToken: string, deviceId?: string): Promise<void> {
  return apiSend(`/me/player/pause${deviceQuery(deviceId)}`, accessToken, "PUT");
}

export function playbackNext(accessToken: string, deviceId?: string): Promise<void> {
  return apiSend(`/me/player/next${deviceQuery(deviceId)}`, accessToken, "POST");
}

export function playbackPrevious(accessToken: string, deviceId?: string): Promise<void> {
  return apiSend(`/me/player/previous${deviceQuery(deviceId)}`, accessToken, "POST");
}

export function playbackSeek(
  accessToken: string,
  positionMs: number,
  deviceId?: string,
): Promise<void> {
  const device = deviceId ? `&device_id=${encodeURIComponent(deviceId)}` : "";
  return apiSend(
    `/me/player/seek?position_ms=${Math.trunc(positionMs)}${device}`,
    accessToken,
    "PUT",
  );
}

/**
 * Move playback to a device and start it.
 *
 * Needed for "play" when a device is known to Spotify but has no active
 * session: `/me/player/play` alone would 404 there, because there is nothing
 * to resume until the session is transferred.
 */
export function transferPlayback(accessToken: string, deviceId: string): Promise<void> {
  return apiSend("/me/player", accessToken, "PUT", { device_ids: [deviceId], play: true });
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

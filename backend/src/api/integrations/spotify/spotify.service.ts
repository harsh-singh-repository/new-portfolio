import { randomBytes } from "node:crypto";

import {
  buildAuthorizeUrl,
  exchangeCodeForTokens,
  fetchCurrentlyPlaying,
  fetchDevices,
  fetchPlaybackState,
  fetchRecentlyPlayed,
  fetchUserProfile,
  hasControlScope,
  hasPlaybackStateScope,
  playbackNext,
  playbackPause,
  playbackPrevious,
  playbackResume,
  playbackSeek,
  SpotifyAuthError,
  SpotifyNoActiveDeviceError,
  SpotifyRateLimitError,
  SpotifyRestrictedError,
  transferPlayback,
} from "@/api/integrations/spotify/spotify.client";
import {
  toAllowedActionsDto,
  toRepeatMode,
  toSpotifyDeviceDto,
  toSpotifyTrackDto,
  type SpotifyAllowedActionsDto,
  type SpotifyDeviceDto,
  type SpotifyTrackDto,
} from "@/api/integrations/spotify/spotify.mapper";
import {
  getConnectionState,
  getGrantedScopes,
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
const PLAYER_KEY = "spotify:player";
const SCOPES_KEY = "spotify:scopes";

/**
 * Player snapshot lifetime.
 *
 * Short, because the mini player is a transport control and a stale snapshot
 * shows a paused button for a track that is playing. The client interpolates
 * progress locally between polls, so this only bounds how long a *state*
 * change (pause, track change) can take to appear — not how smooth the
 * progress bar is.
 */
const PLAYER_TTL_SECONDS = 5;

/** The scope set changes only at authorization, so it can be cached longer. */
const SCOPES_TTL_SECONDS = 120;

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

  logger.info(
    {
      payload: payload === null ? "null" : "object",
      playing: payload?.is_playing,
      type: payload?.currently_playing_type,
      title: payload?.item?.name,
    },
    "Spotify current raw",
  );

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
  logger.info(
    { items: payload?.items?.length, payload: payload === null ? "null" : "object" },
    "Spotify recent raw",
  );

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
// Player
// ---------------------------------------------------------------------------

/** Why the transport controls are or are not usable by a given caller. */
export type SpotifyControlReason =
  /** Controls work. */
  | "ok"
  /** Spotify is not connected at all. */
  | "not-connected"
  /** Connected, but the stored grant predates the control scopes. */
  | "needs-reauth"
  /** Controls exist but this caller is not allowed to use them. */
  | "admin-only"
  /** Allowed, but there is no device with an open session to command. */
  | "no-device";

export interface SpotifyPlayerResult {
  status: SpotifyActivityStatus;
  /** True when Spotify reports a device with an open playback session. */
  active: boolean;
  isPlaying: boolean;
  /**
   * Position within the track, corrected for how long the snapshot has been
   * cached — so a client that starts interpolating from the moment it receives
   * this is not already seconds behind.
   */
  progressMs: number | null;
  durationMs: number | null;
  track: SpotifyTrackDto | null;
  device: SpotifyDeviceDto | null;
  shuffle: boolean;
  repeat: "off" | "track" | "context";
  /** Derived from Spotify's `disallows`; see `toAllowedActionsDto`. */
  allowed: SpotifyAllowedActionsDto;
  canControl: boolean;
  controlReason: SpotifyControlReason;
}

/** Snapshot plus the moment it was taken, so staleness can be corrected for. */
interface PlayerSnapshot {
  track: SpotifyTrackDto | null;
  active: boolean;
  isPlaying: boolean;
  progressMs: number | null;
  durationMs: number | null;
  device: SpotifyDeviceDto | null;
  shuffle: boolean;
  repeat: "off" | "track" | "context";
  allowed: SpotifyAllowedActionsDto;
  capturedAt: number;
}

/** The shape returned when there is nothing playing anywhere. */
function idleSnapshot(track: SpotifyTrackDto | null): PlayerSnapshot {
  return {
    track,
    active: false,
    isPlaying: false,
    progressMs: null,
    durationMs: track?.durationMs ?? null,
    device: null,
    shuffle: false,
    repeat: "off",
    allowed: toAllowedActionsDto(null),
    capturedAt: Date.now(),
  };
}

/** The last played track, via the shared recently-played cache. */
function loadLastPlayed(): Promise<SpotifyTrackDto | null> {
  return cache
    .resolve(`${RECENT_KEY}:1`, env.CACHE_TTL_SPOTIFY_RECENT, () => loadRecentlyPlayed(1), {
      staleOnError: true,
    })
    .then((tracks) => tracks[0] ?? null);
}

/**
 * Snapshot for a grant that cannot read full player state.
 *
 * `/me/player/currently-playing` is covered by the older
 * `user-read-currently-playing` scope, so the live track, playing flag and
 * position are all still available — only the device, shuffle/repeat and
 * allowed-actions context are not. That is a far better degradation than
 * reporting an outage: the player stays live and accurate, and only the
 * transport is unavailable.
 */
async function loadLimitedPlayerSnapshot(): Promise<PlayerSnapshot> {
  const accessToken = await getValidAccessToken();
  const payload = await fetchCurrentlyPlaying(accessToken);

  const isTrack = !payload?.item?.type || payload.item.type === "track";
  const track =
    payload?.item && isTrack
      ? toSpotifyTrackDto(payload.item, {
          isPlaying: payload.is_playing ?? false,
          progressMs: payload.progress_ms ?? null,
        })
      : null;

  // 204, an ad, or a podcast. Nothing live to show, so fall back to history.
  if (!track) {
    return idleSnapshot(await loadLastPlayed());
  }

  return {
    track,
    // "Active" in the sense the UI cares about: something is loaded in a
    // player right now, even though which device it is cannot be read.
    active: true,
    isPlaying: payload?.is_playing ?? false,
    progressMs: typeof payload?.progress_ms === "number" ? payload.progress_ms : null,
    durationMs: track.durationMs ?? null,
    device: null,
    shuffle: false,
    repeat: "off",
    allowed: toAllowedActionsDto(null),
    capturedAt: Date.now(),
  };
}

async function loadPlayerSnapshot(): Promise<PlayerSnapshot> {
  const accessToken = await getValidAccessToken();
  const payload = await fetchPlaybackState(accessToken);

  // 204 — no device has an open session. Show the last played track instead so
  // the player is never an empty box.
  if (!payload) {
    return idleSnapshot(await loadLastPlayed());
  }

  const device = toSpotifyDeviceDto(payload.device);
  const allowed = toAllowedActionsDto(payload.actions?.disallows);

  // An ad break, a podcast episode or a local file arrives without a usable
  // track. Playback is genuinely active, so keep the device and controls —
  // only the metadata is missing.
  const isTrack = !payload.item?.type || payload.item.type === "track";
  const track = isTrack
    ? toSpotifyTrackDto(payload.item, {
        isPlaying: payload.is_playing ?? false,
        progressMs: payload.progress_ms ?? null,
      })
    : null;

  return {
    track,
    active: true,
    isPlaying: payload.is_playing ?? false,
    progressMs: typeof payload.progress_ms === "number" ? payload.progress_ms : null,
    durationMs: track?.durationMs ?? null,
    device,
    shuffle: payload.shuffle_state ?? false,
    repeat: toRepeatMode(payload.repeat_state),
    allowed,
    capturedAt: Date.now(),
  };
}

/**
 * Advance a cached position by the time the snapshot sat in the cache.
 *
 * Without this the progress bar jumps backwards on every poll: the client has
 * been interpolating forward for five seconds and then receives a position
 * captured at the start of that window.
 */
function correctProgress(snapshot: PlayerSnapshot): number | null {
  if (snapshot.progressMs === null) return null;
  if (!snapshot.isPlaying) return snapshot.progressMs;

  const advanced = snapshot.progressMs + (Date.now() - snapshot.capturedAt);
  return snapshot.durationMs ? Math.min(advanced, snapshot.durationMs) : advanced;
}

/** Cached scope lookup — read on every poll, changed only at authorization. */
function loadGrantedScopes(): Promise<string[]> {
  return cache.resolve(SCOPES_KEY, SCOPES_TTL_SECONDS, getGrantedScopes, { staleOnError: true });
}

/**
 * Whether this caller may send playback commands, and why not when they may
 * not. Evaluated per request — it depends on who is asking — while the
 * snapshot it accompanies is shared.
 */
function resolveControlAccess(
  scopes: readonly string[],
  isAdmin: boolean,
  active: boolean,
): { canControl: boolean; controlReason: SpotifyControlReason } {
  if (scopes.length === 0) {
    return { canControl: false, controlReason: "not-connected" };
  }

  // Checked before the admin gate, because it is the more useful thing to say:
  // telling the owner "reserved for the site owner" when they *are* the owner
  // and the real problem is a narrow grant sends them looking in the wrong
  // place entirely.
  if (!hasControlScope(scopes)) {
    return { canControl: false, controlReason: "needs-reauth" };
  }

  if (!env.SPOTIFY_PUBLIC_CONTROLS && !isAdmin) {
    return { canControl: false, controlReason: "admin-only" };
  }

  // Without an active session there is nothing to pause or skip. "Play" is
  // still offered, because it can transfer to a known idle device.
  if (!active) {
    return { canControl: true, controlReason: "no-device" };
  }

  return { canControl: true, controlReason: "ok" };
}

/**
 * Player state for the mini player.
 *
 * Like `getNowPlaying`, every ordinary failure is a status rather than a throw
 * — the homepage renders the player in a quiet fallback instead of breaking.
 */
export async function getPlayer(options: { isAdmin: boolean }): Promise<SpotifyPlayerResult> {
  /**
   * Scopes are resolved *before* any player call, not after.
   *
   * `GET /me/player` answers 401 when `user-read-playback-state` is missing,
   * which is indistinguishable from a revoked token at the HTTP layer. Reading
   * the grant first is what lets a narrow authorization fall back to the
   * endpoint it *can* use instead of being reported as an upstream outage.
   */
  const scopes = await loadGrantedScopes().catch(() => [] as string[]);
  const fullState = hasPlaybackStateScope(scopes);

  let snapshot: PlayerSnapshot;

  try {
    snapshot = await cache.resolve(
      // Separate keys: the two readers produce different shapes, and a
      // reconnect that widens the grant must not be answered from the narrow
      // snapshot still sitting in the cache.
      fullState ? PLAYER_KEY : `${PLAYER_KEY}:limited`,
      PLAYER_TTL_SECONDS,
      fullState ? loadPlayerSnapshot : loadLimitedPlayerSnapshot,
      {
        // A brief upstream blip should leave the last known state on screen
        // rather than collapsing the player to an error.
        staleOnError: true,
      },
    );
  } catch (error) {
    if (!isApiError(error) || error.code !== "NOT_CONFIGURED") {
      await markError(error instanceof Error ? error.message : "Unknown Spotify failure").catch(
        () => undefined,
      );
    }

    const status = classify(error, "player");
    return {
      status,
      active: false,
      isPlaying: false,
      progressMs: null,
      durationMs: null,
      track: null,
      device: null,
      shuffle: false,
      repeat: "off",
      allowed: toAllowedActionsDto(null),
      canControl: false,
      controlReason: status === "not-configured" ? "not-connected" : "no-device",
    };
  }

  const { canControl, controlReason } = resolveControlAccess(
    scopes,
    options.isAdmin,
    snapshot.active,
  );

  return {
    status: "ready",
    active: snapshot.active,
    isPlaying: snapshot.isPlaying,
    progressMs: correctProgress(snapshot),
    durationMs: snapshot.durationMs,
    track: snapshot.track,
    device: snapshot.device,
    shuffle: snapshot.shuffle,
    repeat: snapshot.repeat,
    allowed: snapshot.allowed,
    canControl,
    controlReason,
  };
}

// ---------------------------------------------------------------------------
// Playback commands
// ---------------------------------------------------------------------------

export type PlaybackAction = "play" | "pause" | "next" | "previous" | "seek";

/** Distinct codes so the UI can say something specific about each refusal. */
function noActiveDevice(detail?: string): ApiError {
  return new ApiError(
    409,
    "NO_ACTIVE_DEVICE",
    detail ??
      "No active Spotify device. Open Spotify on a device and start playing, then try again.",
  );
}

/**
 * Resume playback, transferring to an idle device when nothing is active.
 *
 * `PUT /me/player/play` 404s when no device holds a session — common when
 * Spotify is open but stopped. Spotify still lists those devices, so the
 * session is transferred to the most plausible one and started there, which is
 * what a listener means by pressing play.
 */
async function resumeOrTransfer(accessToken: string, deviceId?: string): Promise<void> {
  try {
    await playbackResume(accessToken, deviceId);
    return;
  } catch (error) {
    if (!(error instanceof SpotifyNoActiveDeviceError)) throw error;

    const devices = (await fetchDevices(accessToken))?.devices ?? [];
    // A restricted device cannot be driven by the API at all, so it is not a
    // candidate no matter how recently it was used.
    const target =
      devices.find((d) => d.is_active && d.id) ?? devices.find((d) => d.id && !d.is_restricted);

    if (!target?.id) {
      throw noActiveDevice();
    }

    logger.info({ device: target.name }, "Transferring Spotify playback to an idle device");
    await transferPlayback(accessToken, target.id);
  }
}

/**
 * Run one transport command.
 *
 * Authorization is the caller's responsibility — the controller decides who may
 * reach this. Everything here is about translating Spotify's refusals into
 * codes the player can explain.
 */
export async function runPlaybackCommand(
  action: PlaybackAction,
  options: { positionMs?: number; deviceId?: string } = {},
): Promise<void> {
  const scopes = await loadGrantedScopes();

  if (scopes.length === 0) {
    throw ApiError.notConfigured(
      "Spotify is not connected. Authorize the integration before controlling playback.",
    );
  }

  // Caught before the call, so the failure names the fix rather than echoing a
  // bare 403 from Spotify.
  if (!hasControlScope(scopes)) {
    throw new ApiError(
      403,
      "SPOTIFY_SCOPE_MISSING",
      "The stored Spotify authorization does not include playback control. " +
        "Reconnect Spotify from the admin dashboard to grant it.",
    );
  }

  const accessToken = await getValidAccessToken();
  const { deviceId } = options;

  try {
    switch (action) {
      case "play":
        await resumeOrTransfer(accessToken, deviceId);
        break;
      case "pause":
        await playbackPause(accessToken, deviceId);
        break;
      case "next":
        await playbackNext(accessToken, deviceId);
        break;
      case "previous":
        await playbackPrevious(accessToken, deviceId);
        break;
      case "seek": {
        if (typeof options.positionMs !== "number") {
          throw ApiError.badRequest("A seek requires positionMs.");
        }
        await playbackSeek(accessToken, Math.max(0, options.positionMs), deviceId);
        break;
      }
    }
  } catch (error) {
    if (error instanceof SpotifyNoActiveDeviceError) {
      throw noActiveDevice();
    }

    if (error instanceof SpotifyRestrictedError) {
      logger.warn({ action, reason: error.message }, "Spotify refused a playback command");
      throw new ApiError(
        403,
        "PLAYBACK_RESTRICTED",
        // Premium is the overwhelmingly common cause, and the API does not
        // always say so outright, so it is named here.
        `Spotify would not allow that: ${error.message}. ` +
          "Playback control requires Spotify Premium and an unrestricted device.",
      );
    }

    if (error instanceof SpotifyRateLimitError) {
      throw ApiError.tooManyRequests(
        `Spotify is rate limiting playback commands. Retry in ${error.retryAfterSeconds}s.`,
      );
    }

    if (error instanceof SpotifyAuthError) {
      throw ApiError.notConfigured(
        "Spotify rejected the stored credentials. Reconnect the integration.",
      );
    }

    throw error;
  }

  // The cached snapshot describes the state before this command. Dropping it
  // means the next poll reflects the change instead of contradicting the
  // optimistic UI for up to a full TTL. By prefix, so the narrow-grant variant
  // goes too.
  cache.invalidate(PLAYER_KEY, { prefix: true });
  cache.invalidate(NOW_PLAYING_KEY);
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

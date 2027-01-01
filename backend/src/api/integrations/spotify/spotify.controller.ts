import type { Request, RequestHandler, Response } from "express";

import {
  completeAuthorization,
  createAuthorizationState,
  getNowPlaying,
  getPlayer,
  getRecentlyPlayed,
  getStatus,
  runPlaybackCommand,
} from "@/api/integrations/spotify/spotify.service";
import { disconnect } from "@/api/integrations/spotify/spotify.tokens";
import { env, isProduction } from "@/config/env";
import { logger } from "@/config/logger";
import { cache } from "@/lib/cache";
import { safeEqual } from "@/lib/crypto";
import { ApiError } from "@/utils/api-error";
import { sendSuccess } from "@/utils/api-response";
import { validatedBody, validatedParams } from "@/middleware/validate";
import type {
  PlaybackCommandBody,
  PlaybackParams,
} from "@/api/integrations/spotify/spotify.schema";

const STATE_COOKIE = "spotify_oauth_state";
const STATE_TTL_MS = 10 * 60_000;

/**
 * Gate for starting the OAuth flow.
 *
 * Without this, the authorize endpoint is open to anyone: they would be sent
 * to Spotify, sign in with their own account, and the callback would store
 * their refresh token as the site's — silently replacing whose listening
 * activity the homepage shows.
 *
 * A signed-in admin is the normal path. `SPOTIFY_SETUP_TOKEN` remains as a
 * fallback for connecting the integration from a terminal, or before the
 * dashboard is reachable in a fresh deployment.
 */
function assertSetupAuthorized(req: Request): void {
  if (req.admin) return;

  if (!env.SPOTIFY_SETUP_TOKEN) {
    throw ApiError.unauthorized(
      "Sign in to the admin dashboard to connect Spotify, or set SPOTIFY_SETUP_TOKEN in " +
        "backend/.env and call this endpoint with ?token=<that value>.",
    );
  }

  const supplied = typeof req.query.token === "string" ? req.query.token : "";

  if (!supplied || !safeEqual(supplied, env.SPOTIFY_SETUP_TOKEN)) {
    logger.warn({ ip: req.ip }, "Rejected Spotify authorization attempt: bad setup token");
    throw ApiError.forbidden("Invalid setup token.");
  }
}

/** Minimal self-contained page, used when no post-auth redirect is configured. */
function renderResultPage(res: Response, params: { ok: boolean; message: string }): void {
  const { ok, message } = params;
  const accent = ok ? "#3dd68c" : "#e5484d";

  res
    .status(ok ? 200 : 400)
    .type("html")
    .send(
      `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${ok ? "Spotify connected" : "Spotify connection failed"}</title>
<style>
  body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0b0d;
       color:#ededf0;font:14px/1.6 ui-sans-serif,system-ui,sans-serif}
  .card{max-width:30rem;padding:1.75rem;border:1px solid #26262c;border-radius:.5rem;
        background:#121215}
  .label{font:600 11px/1 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;
         color:${accent}}
  p{margin:.75rem 0 0;color:#a1a1aa}
  code{font-family:ui-monospace,monospace;color:#a78bfa}
</style></head>
<body><div class="card">
  <p class="label">${ok ? "Connected" : "Failed"}</p>
  <p>${message}</p>
  <p>You can close this tab.</p>
</div></body></html>`,
    );
}

export const startAuthorization: RequestHandler = (req, res) => {
  assertSetupAuthorized(req);

  const { state, url } = createAuthorizationState();

  // The state is echoed back by Spotify and compared against this cookie, so a
  // callback that did not originate here is rejected.
  res.cookie(STATE_COOKIE, state, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax", // Must survive the cross-site redirect back from Spotify.
    maxAge: STATE_TTL_MS,
    path: "/api/integrations/spotify",
  });

  res.redirect(url);
};

export const handleCallback: RequestHandler = async (req, res) => {
  const redirectTarget = env.SPOTIFY_POST_AUTH_REDIRECT;

  const finish = (ok: boolean, message: string): void => {
    res.clearCookie(STATE_COOKIE, { path: "/api/integrations/spotify" });

    if (redirectTarget) {
      const url = new URL(redirectTarget);
      url.searchParams.set("spotify", ok ? "connected" : "error");
      if (!ok) url.searchParams.set("reason", message);
      res.redirect(url.toString());
      return;
    }

    renderResultPage(res, { ok, message });
  };

  // Spotify reports a declined consent screen this way.
  if (typeof req.query.error === "string") {
    finish(false, `Spotify returned "${req.query.error}".`);
    return;
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";

  // cookie-parser types `req.cookies` as `any`; narrow it before reading.
  const cookies: Record<string, unknown> =
    typeof req.cookies === "object" && req.cookies !== null
      ? (req.cookies as Record<string, unknown>)
      : {};
  const expected = cookies[STATE_COOKIE];

  if (!code) {
    finish(false, "No authorization code was returned.");
    return;
  }

  if (typeof expected !== "string" || !expected) {
    finish(false, "The authorization session expired. Start the flow again.");
    return;
  }

  if (!state || !safeEqual(state, expected)) {
    logger.warn({ ip: req.ip }, "Spotify callback state mismatch");
    finish(false, "State verification failed. Start the flow again.");
    return;
  }

  try {
    const { accountLabel } = await completeAuthorization(code);
    finish(
      true,
      accountLabel ? `Spotify is now connected as ${accountLabel}.` : "Spotify is now connected.",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The authorization could not be completed.";
    finish(false, message);
  }
};

/**
 * Gate for changing what is playing.
 *
 * Reads are public; writes are not. Only one Spotify account is ever connected
 * here, so an open control endpoint would let any visitor pause or skip the
 * music on Harsh's own device. A signed-in admin is the normal path;
 * `SPOTIFY_PUBLIC_CONTROLS` exists for the deliberate choice to let visitors
 * play with it.
 */
function assertPlaybackAuthorized(req: Request): void {
  if (env.SPOTIFY_PUBLIC_CONTROLS) return;
  if (req.admin) return;

  throw ApiError.unauthorized(
    "Playback control is limited to the site owner. " +
      "Set SPOTIFY_PUBLIC_CONTROLS=true in backend/.env to open it to visitors.",
  );
}

export const nowPlaying: RequestHandler = async (_req, res) => {
  const result = await getNowPlaying();
  sendSuccess(res, result);
};

/**
 * Live player state.
 *
 * `canControl` depends on who is asking, so this response is per-caller and
 * must never be shared by a CDN — the route sets `no-store`. Upstream calls
 * are still absorbed by the service's own short-lived snapshot cache.
 */
export const playerState: RequestHandler = async (req, res) => {
  const result = await getPlayer({ isAdmin: Boolean(req.admin) });
  sendSuccess(res, result);
};

export const playbackCommand: RequestHandler = async (req, res) => {
  assertPlaybackAuthorized(req);

  const { action } = validatedParams<PlaybackParams>(req);
  const { positionMs, deviceId } = validatedBody<PlaybackCommandBody>(req);

  await runPlaybackCommand(action, {
    ...(positionMs !== undefined ? { positionMs } : {}),
    ...(deviceId !== undefined ? { deviceId } : {}),
  });

  logger.debug({ action, admin: req.admin?.email ?? "public" }, "Spotify playback command");

  // The client refetches immediately; returning the action keeps the response
  // self-describing without a second round trip to learn what happened.
  sendSuccess(res, { action });
};

export const recentlyPlayed: RequestHandler = async (req, res) => {
  const raw = Number(req.query.limit ?? 5);
  const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 20) : 5;

  const result = await getRecentlyPlayed(limit);
  sendSuccess(res, result);
};

export const status: RequestHandler = async (_req, res) => {
  const result = await getStatus();
  // `lastError` can describe an upstream failure; it is useful for the
  // dashboard and harmless here, but credentials never appear in this payload.
  sendSuccess(res, result);
};

export const disconnectSpotify: RequestHandler = async (req, res) => {
  assertSetupAuthorized(req);
  await disconnect();

  // Cached snapshots and the cached scope set both describe a connection that
  // no longer exists; without this the player would keep reporting controllable
  // playback for the rest of their TTL.
  cache.invalidate("spotify:", { prefix: true });

  sendSuccess(res, { disconnected: true });
};

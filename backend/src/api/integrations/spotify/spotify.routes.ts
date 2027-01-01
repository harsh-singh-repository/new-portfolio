import { Router } from "express";

import {
  disconnectSpotify,
  handleCallback,
  nowPlaying,
  playbackCommand,
  playerState,
  recentlyPlayed,
  startAuthorization,
  status,
} from "@/api/integrations/spotify/spotify.controller";
import {
  playbackCommandSchema,
  playbackParamsSchema,
} from "@/api/integrations/spotify/spotify.schema";
import { noStore, publicCache } from "@/middleware/cache-control";
import { requireTrustedOrigin } from "@/middleware/origin-check";
import { integrationLimiter, playbackLimiter } from "@/middleware/rate-limit";
import { validate } from "@/middleware/validate";

export const spotifyRouter: Router = Router();

/**
 * Public activity. The shared cache absorbs most traffic, so these rarely
 * reach Spotify. The short `s-maxage` keeps the widget feeling live without
 * letting every visitor trigger an upstream call.
 */
spotifyRouter.get("/now-playing", integrationLimiter, publicCache(20, 60), nowPlaying);
spotifyRouter.get("/recently-played", integrationLimiter, publicCache(120, 300), recentlyPlayed);

/**
 * Live player state for the mini player.
 *
 * `no-store`, unlike the activity endpoints above: the payload carries
 * `canControl`, which differs between a visitor and the signed-in admin, so a
 * shared cache would hand one caller's permissions to another. Upstream calls
 * are protected by the service's 5-second snapshot cache instead of by HTTP.
 */
spotifyRouter.get("/player", integrationLimiter, noStore, playerState);

/**
 * Transport commands.
 *
 * Authorization is enforced in the controller, which defaults to an admin
 * session — these change what is playing on a real device, so they are not
 * public unless `SPOTIFY_PUBLIC_CONTROLS` says so. `requireTrustedOrigin`
 * covers CSRF for the cookie-authenticated case, and the action is validated
 * against an allowlist before the controller sees it.
 */
spotifyRouter.post(
  "/player/:action",
  playbackLimiter,
  noStore,
  requireTrustedOrigin,
  validate({ params: playbackParamsSchema, body: playbackCommandSchema }),
  playbackCommand,
);

/** Connection state. No credentials in the payload, but not worth caching. */
spotifyRouter.get("/status", integrationLimiter, noStore, status);

/**
 * Authorization. Gated inside the controller by either a signed-in admin
 * session or SPOTIFY_SETUP_TOKEN — an open authorize endpoint would let
 * anyone bind their own Spotify account to this site. Never cached.
 *
 * `/auth` and `/callback` are GET because the browser is redirected through
 * them, so the origin check (which only guards unsafe methods) does not apply;
 * the CSRF defence there is the signed `state` cookie instead.
 */
spotifyRouter.get("/auth", integrationLimiter, noStore, startAuthorization);
spotifyRouter.get("/callback", integrationLimiter, noStore, handleCallback);
spotifyRouter.post(
  "/disconnect",
  integrationLimiter,
  noStore,
  requireTrustedOrigin,
  disconnectSpotify,
);

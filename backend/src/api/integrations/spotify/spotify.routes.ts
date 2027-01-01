import { Router } from "express";

import {
  disconnectSpotify,
  handleCallback,
  nowPlaying,
  recentlyPlayed,
  startAuthorization,
  status,
} from "@/api/integrations/spotify/spotify.controller";
import { noStore, publicCache } from "@/middleware/cache-control";
import { requireTrustedOrigin } from "@/middleware/origin-check";
import { integrationLimiter } from "@/middleware/rate-limit";

export const spotifyRouter: Router = Router();

/**
 * Public activity. The shared cache absorbs most traffic, so these rarely
 * reach Spotify. The short `s-maxage` keeps the widget feeling live without
 * letting every visitor trigger an upstream call.
 */
spotifyRouter.get("/now-playing", integrationLimiter, publicCache(20, 60), nowPlaying);
spotifyRouter.get("/recently-played", integrationLimiter, publicCache(120, 300), recentlyPlayed);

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

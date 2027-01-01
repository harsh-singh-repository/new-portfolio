import { z } from "zod";

/**
 * Request contracts for the playback endpoints.
 *
 * The action arrives in the path rather than the body so the allowlist is
 * enforced by the router itself: an unrecognised action is a 422 before any
 * controller code runs, and no string from a request ever reaches the Spotify
 * client as a URL fragment.
 */

export const playbackParamsSchema = z.object({
  action: z.enum(["play", "pause", "next", "previous", "seek"]),
});

export type PlaybackParams = z.infer<typeof playbackParamsSchema>;

/**
 * `.default({})` matters: `play`, `pause`, `next` and `previous` need no body
 * at all, and a request without one leaves `req.body` undefined rather than
 * empty — which a bare object schema would reject as invalid.
 */
export const playbackCommandSchema = z
  .object({
    /**
     * Seek target. Capped at 24 hours — far past any real track, but bounded,
     * so a nonsense value is rejected here rather than forwarded to Spotify.
     */
    positionMs: z.coerce
      .number()
      .int()
      .min(0)
      .max(24 * 60 * 60_000)
      .optional(),

    /**
     * Device to target. Optional, and normally omitted: with no device Spotify
     * applies the command to whichever one currently holds the session, which
     * is what the player wants in every ordinary case.
     */
    deviceId: z.string().min(1).max(200).optional(),
  })
  .default({});

export type PlaybackCommandBody = z.infer<typeof playbackCommandSchema>;

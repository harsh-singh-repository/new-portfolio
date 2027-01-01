import { rateLimit, type Options } from "express-rate-limit";

import { env, isTest } from "@/config/env";
import { ApiError } from "@/utils/api-error";

/**
 * Rate limiters.
 *
 * Failures are routed through `next()` so the response keeps the standard
 * error envelope instead of express-rate-limit's default plain-text body.
 * Limiting is disabled under test so suites are not throttled.
 */
function createLimiter(overrides: Partial<Options> = {}) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isTest,
    handler: (_req, _res, next) => {
      next(ApiError.tooManyRequests());
    },
    ...overrides,
  });
}

/** Baseline limiter applied to the whole API surface. */
export const globalLimiter = createLimiter();

/**
 * Much tighter limiter for credential submission, keyed by IP. Guards against
 * password guessing on the single admin account.
 */
export const authLimiter = createLimiter({
  limit: env.AUTH_RATE_LIMIT_MAX,
  windowMs: 15 * 60_000,
  skipSuccessfulRequests: true,
  handler: (_req, _res, next) => {
    next(ApiError.tooManyRequests("Too many sign-in attempts. Try again in a few minutes."));
  },
});

/**
 * Limiter for routes that fan out to third-party APIs. Our own cache absorbs
 * most traffic, but this keeps a hot loop from burning the upstream quota.
 */
export const integrationLimiter = createLimiter({
  limit: 60,
  windowMs: 60_000,
});

/**
 * Limiter for Spotify playback commands.
 *
 * Tighter than the read limiter because each of these changes something real —
 * the track playing on a physical device — and because a held-down skip button
 * is indistinguishable from someone hammering the endpoint. 30/min is well
 * above deliberate use and well below anything that could burn the upstream
 * quota or make playback unusable.
 */
export const playbackLimiter = createLimiter({
  limit: 30,
  windowMs: 60_000,
  handler: (_req, _res, next) => {
    next(ApiError.tooManyRequests("Too many playback commands. Try again in a moment."));
  },
});

import type { RequestHandler } from "express";

import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { ApiError } from "@/utils/api-error";

/** Methods that can change state and therefore need CSRF protection. */
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defence for cookie-authenticated writes.
 *
 * The session cookie is sent automatically by the browser, so without a check
 * any site could submit a form to this API and act as the signed-in admin.
 * `SameSite=lax` already blocks that in current browsers — but it is one
 * setting away from being switched off (a deployment where the API lives on a
 * different site needs `none`), and defence that evaporates on a config change
 * is not defence.
 *
 * So writes additionally require an `Origin` matching the CORS allowlist.
 * Browsers set `Origin` on every unsafe request and it cannot be forged by
 * page JavaScript.
 *
 * Requests with no `Origin` at all are allowed: that is curl, a server-to-
 * server call or a health probe, none of which carry ambient cookie authority
 * the way a browser does.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  if (!UNSAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.get("origin");
  if (!origin) {
    next();
    return;
  }

  if (env.CORS_ORIGINS.includes(origin.replace(/\/+$/, ""))) {
    next();
    return;
  }

  logger.warn(
    { origin, method: req.method, url: req.originalUrl },
    "Blocked a state-changing request from an untrusted origin",
  );
  next(ApiError.forbidden("Request origin is not allowed."));
};

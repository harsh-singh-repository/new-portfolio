import type { Request, RequestHandler } from "express";

import { verifySessionToken } from "@/api/auth/auth.session";
import { resolveSessionAdmin } from "@/api/auth/auth.service";
import { env } from "@/config/env";
import { ApiError } from "@/utils/api-error";
import type { AdminRole } from "@/types/auth";

/** Read the session cookie, narrowing cookie-parser's `any`. */
function readSessionCookie(req: Request): string | null {
  const cookies: unknown = req.cookies;
  if (typeof cookies !== "object" || cookies === null) return null;

  const value = (cookies as Record<string, unknown>)[env.SESSION_COOKIE_NAME];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Populate `req.admin` when a valid session is present.
 *
 * The token is verified cryptographically *and* the admin row is loaded, so a
 * deleted account or a revoked session generation stops working immediately
 * rather than at token expiry. For an admin panel that trade — one indexed
 * primary-key lookup per request — is clearly worth it.
 */
export const attachAdmin: RequestHandler = async (req, _res, next) => {
  const token = readSessionCookie(req);
  if (!token) {
    next();
    return;
  }

  const claims = verifySessionToken(token);
  if (!claims) {
    next();
    return;
  }

  const admin = await resolveSessionAdmin({
    adminId: claims.sub,
    sessionVersion: claims.ver,
  });

  if (admin) {
    req.admin = { id: admin.id, email: admin.email, role: admin.role };
  }

  next();
};

/** Reject the request unless a valid admin session is attached. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.admin) {
    next(ApiError.unauthorized("You must be signed in to do that."));
    return;
  }
  next();
};

/**
 * Restrict a route to specific roles.
 *
 * Always composed after `requireAuth`; a missing session is a 401 (who are
 * you?), an insufficient role is a 403 (I know who you are, and no).
 */
export function requireRole(...roles: AdminRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.admin) {
      next(ApiError.unauthorized("You must be signed in to do that."));
      return;
    }

    if (!roles.includes(req.admin.role)) {
      next(ApiError.forbidden("Your account does not have access to this action."));
      return;
    }

    next();
  };
}

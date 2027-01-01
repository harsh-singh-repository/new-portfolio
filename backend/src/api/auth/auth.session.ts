import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";

import { env, isProduction } from "@/config/env";
import type { AdminRole, SessionPayload } from "@/types/auth";

/**
 * Admin session tokens.
 *
 * The token is carried in an httpOnly cookie rather than returned to the
 * client. That removes the entire class of XSS-steals-the-token attacks:
 * injected JavaScript can make requests as the admin while the page is open,
 * but it cannot read the credential and exfiltrate it for later use.
 *
 * Because the cookie is invisible to JavaScript, the frontend learns who it is
 * from `GET /api/auth/me` instead of decoding a token.
 */

const ISSUER = "hks-portfolio";

interface TokenClaims extends SessionPayload {
  /** Session generation; compared against the admin row on every request. */
  ver: number;
}

export function signSessionToken(params: {
  adminId: string;
  email: string;
  role: AdminRole;
  sessionVersion: number;
}): string {
  const claims: TokenClaims = {
    sub: params.adminId,
    email: params.email,
    role: params.role,
    ver: params.sessionVersion,
  };

  return jwt.sign(claims, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
    issuer: ISSUER,
    algorithm: "HS256",
  });
}

/**
 * Verify a token and return its claims, or null.
 *
 * `algorithms` is pinned: without it, a token could declare `alg: none` or a
 * different algorithm and bypass verification entirely.
 */
export function verifySessionToken(token: string): TokenClaims | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      algorithms: ["HS256"],
    });

    if (typeof decoded === "string") return null;

    const { sub, email, role, ver } = decoded as Partial<TokenClaims>;
    if (typeof sub !== "string" || typeof email !== "string") return null;
    if (role !== "OWNER" && role !== "EDITOR") return null;
    if (typeof ver !== "number") return null;

    return { sub, email, role, ver };
  } catch {
    // Expired, malformed or wrongly signed — all equally "not authenticated".
    return null;
  }
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    // `none` is meaningless without Secure, and browsers reject the pair.
    secure: isProduction || env.SESSION_COOKIE_SAMESITE === "none",
    sameSite: env.SESSION_COOKIE_SAMESITE,
    path: "/",
    ...(env.SESSION_COOKIE_DOMAIN ? { domain: env.SESSION_COOKIE_DOMAIN } : {}),
  };
}

/** Rough parse of `JWT_EXPIRES_IN` into milliseconds for the cookie Max-Age. */
function sessionMaxAgeMs(): number {
  const match = /^(\d+)\s*([smhd])?$/.exec(env.JWT_EXPIRES_IN.trim());
  if (!match) return 7 * 86_400_000;

  const amount = Number(match[1]);
  const unit = match[2] ?? "s";
  const multiplier = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit] ?? 1000;

  return amount * multiplier;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: sessionMaxAgeMs(),
  });
}

export function clearSessionCookie(res: Response): void {
  // Attributes must match those used to set it, or the browser keeps the
  // original cookie and "logout" silently does nothing.
  res.clearCookie(env.SESSION_COOKIE_NAME, cookieOptions());
}

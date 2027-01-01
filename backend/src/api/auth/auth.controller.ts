import type { RequestHandler } from "express";

import type { ChangePasswordInput, LoginInput } from "@/api/auth/auth.schema";
import { clearSessionCookie, setSessionCookie } from "@/api/auth/auth.session";
import { authenticate, changePassword, revokeAllSessions } from "@/api/auth/auth.service";
import { validatedBody } from "@/middleware/validate";
import { ApiError } from "@/utils/api-error";
import { sendSuccess } from "@/utils/api-response";

export const login: RequestHandler = async (req, res) => {
  const { email, password } = validatedBody<LoginInput>(req);
  const { admin, token } = await authenticate({ email, password });

  // The token goes in an httpOnly cookie and is never part of the body, so
  // page JavaScript cannot read it even if the dashboard is ever XSS'd.
  setSessionCookie(res, token);

  sendSuccess(res, { admin });
};

export const logout: RequestHandler = (_req, res) => {
  clearSessionCookie(res);
  // Unconditionally successful: signing out when already signed out is not an
  // error, and reporting one would only confuse the client.
  sendSuccess(res, { signedOut: true });
};

export const me: RequestHandler = (req, res) => {
  if (!req.admin) {
    throw ApiError.unauthorized("Not signed in.");
  }
  sendSuccess(res, { admin: req.admin });
};

/** Sign out of every device by invalidating the session generation. */
export const logoutEverywhere: RequestHandler = async (req, res) => {
  if (!req.admin) throw ApiError.unauthorized();

  await revokeAllSessions(req.admin.id);
  clearSessionCookie(res);

  sendSuccess(res, { signedOut: true });
};

export const updatePassword: RequestHandler = async (req, res) => {
  if (!req.admin) throw ApiError.unauthorized();

  const { currentPassword, newPassword } = validatedBody<ChangePasswordInput>(req);

  await changePassword({ adminId: req.admin.id, currentPassword, newPassword });

  // Changing the password bumps the session generation, which invalidates
  // every token — including the one in this tab. Rather than quietly issuing
  // a replacement, the cookie is cleared and a fresh sign-in is required: if
  // the password was changed because it may have been compromised, silently
  // keeping a session alive is the wrong behaviour.
  clearSessionCookie(res);

  sendSuccess(res, { passwordChanged: true, signedOut: true });
};

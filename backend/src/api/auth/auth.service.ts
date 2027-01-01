import bcrypt from "bcryptjs";

import { signSessionToken } from "@/api/auth/auth.session";
import { logger } from "@/config/logger";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";
import type { AdminRole } from "@/types/auth";

/**
 * Admin authentication.
 *
 * There is one account in practice, which makes it a single, high-value
 * target: the whole dashboard sits behind this one check.
 */

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  lastLoginAt: string | null;
}

/**
 * A bcrypt hash of a throwaway value, compared against when no account
 * matches.
 *
 * Without it, a missing email returns noticeably faster than a wrong password,
 * and that timing difference is enough to enumerate which addresses exist.
 * Generated once at module load.
 */
const DUMMY_HASH = bcrypt.hashSync("no-such-account-timing-equalizer", 12);

export async function authenticate(params: {
  email: string;
  password: string;
}): Promise<{ admin: AuthenticatedAdmin; token: string }> {
  const email = params.email.trim().toLowerCase();
  const record = await prisma.admin.findUnique({ where: { email } });

  // Always run a comparison, so the response time does not reveal whether the
  // address exists.
  const passwordMatches = await bcrypt.compare(params.password, record?.passwordHash ?? DUMMY_HASH);

  if (!record || !passwordMatches) {
    logger.warn({ email }, "Failed admin sign-in attempt");
    // One message for both failures: naming which half was wrong is a gift to
    // an attacker and no help to a legitimate user.
    throw ApiError.unauthorized("Incorrect email or password.");
  }

  const admin = await prisma.admin.update({
    where: { id: record.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signSessionToken({
    adminId: admin.id,
    email: admin.email,
    role: admin.role,
    sessionVersion: admin.sessionVersion,
  });

  logger.info({ adminId: admin.id, email: admin.email }, "Admin signed in");

  return { admin: toAuthenticatedAdmin(admin), token };
}

export function toAuthenticatedAdmin(admin: {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  lastLoginAt: Date | null;
}): AuthenticatedAdmin {
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
  };
}

/** Load the admin named by a verified token, if the session is still valid. */
export async function resolveSessionAdmin(params: {
  adminId: string;
  sessionVersion: number;
}): Promise<AuthenticatedAdmin | null> {
  const admin = await prisma.admin.findUnique({ where: { id: params.adminId } });

  // Deleted account: the token is cryptographically fine but means nothing.
  if (!admin) return null;

  // Session was revoked (signed out everywhere, or password changed).
  if (admin.sessionVersion !== params.sessionVersion) return null;

  return toAuthenticatedAdmin(admin);
}

/**
 * Invalidate every issued token for an admin.
 *
 * Used by "sign out everywhere" and after a password change — the point at
 * which any session opened with the old password must stop working.
 */
export async function revokeAllSessions(adminId: string): Promise<void> {
  await prisma.admin.update({
    where: { id: adminId },
    data: { sessionVersion: { increment: 1 } },
  });
  logger.info({ adminId }, "Revoked all admin sessions");
}

export async function changePassword(params: {
  adminId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const admin = await prisma.admin.findUnique({ where: { id: params.adminId } });
  if (!admin) throw ApiError.unauthorized();

  const matches = await bcrypt.compare(params.currentPassword, admin.passwordHash);
  if (!matches) {
    throw ApiError.unauthorized("Your current password is incorrect.");
  }

  const passwordHash = await bcrypt.hash(params.newPassword, 12);

  // Bumping the version in the same write means every other signed-in device
  // is logged out the moment the password changes.
  await prisma.admin.update({
    where: { id: params.adminId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
  });

  logger.info({ adminId: params.adminId }, "Admin password changed");
}

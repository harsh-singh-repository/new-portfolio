import bcrypt from "bcryptjs";

import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { prisma, disconnectDatabase } from "@/lib/prisma";

/**
 * Database seed.
 *
 * Phase 1 bootstraps the first admin account so the dashboard can be signed
 * into. Later phases extend this with default profile, social links and
 * integration rows.
 *
 * Idempotent: running it repeatedly will not overwrite an existing admin's
 * password, so it is safe to re-run after a migration.
 */
async function seedAdmin(): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    logger.warn(
      "ADMIN_EMAIL / ADMIN_PASSWORD are not set — skipping admin seed. " +
        "Set both in backend/.env and re-run `npm run db:seed` to create the dashboard login.",
    );
    return;
  }

  const existing = await prisma.admin.findUnique({ where: { email: env.ADMIN_EMAIL } });
  if (existing) {
    logger.info({ email: existing.email }, "Admin already exists — left unchanged");
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const admin = await prisma.admin.create({
    data: {
      email: env.ADMIN_EMAIL,
      passwordHash,
      name: env.ADMIN_NAME ?? "Admin",
      role: "OWNER",
    },
  });

  logger.info({ email: admin.email, role: admin.role }, "Created initial admin account");
}

async function main(): Promise<void> {
  await seedAdmin();
}

main()
  .catch((error: unknown) => {
    logger.error(
      { err: error instanceof Error ? { message: error.message, stack: error.stack } : error },
      "Seed failed",
    );
    process.exitCode = 1;
  })
  .finally(() => {
    void disconnectDatabase();
  });

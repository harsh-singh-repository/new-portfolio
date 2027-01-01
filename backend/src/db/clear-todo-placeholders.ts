import { logger } from "@/config/logger";
import { disconnectDatabase, prisma } from "@/lib/prisma";

/**
 * One-off migration of the original `TODO - ...` sentinel values to empty.
 *
 * The sentinel predates the profile editor. Once the field became editable it
 * became actively harmful: `TODO - add your email` fails the email validation
 * that both the form and the API apply, which blocked every profile save.
 * Empty is the state the schema, the editor and the public placeholder all
 * agree on.
 *
 * Idempotent, and only touches values that still start with the marker — a
 * real value Harsh has since typed is never overwritten.
 */
async function main(): Promise<void> {
  const profile = await prisma.profile.findFirst();
  if (!profile) {
    logger.warn("No profile row found; nothing to clear.");
    return;
  }

  const isSentinel = (value: string) => value.trim().startsWith("TODO");

  const data: { bio?: string; location?: string; email?: string } = {};
  if (isSentinel(profile.bio)) data.bio = "";
  if (isSentinel(profile.location)) data.location = "";
  if (isSentinel(profile.email)) data.email = "";

  if (Object.keys(data).length === 0) {
    logger.info("No sentinel values left to clear.");
    return;
  }

  await prisma.profile.update({ where: { id: profile.id }, data });
  logger.info({ cleared: Object.keys(data) }, "Cleared TODO placeholders");
}

main()
  .catch((error: unknown) => {
    logger.error(
      { err: error instanceof Error ? { message: error.message, stack: error.stack } : error },
      "Failed to clear placeholders",
    );
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());

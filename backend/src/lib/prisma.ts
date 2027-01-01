import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { env, isDevelopment, isProduction } from "@/config/env";
import { logger } from "@/config/logger";

/**
 * Prisma client singleton.
 *
 * Prisma 7 connects through a driver adapter rather than a bundled engine, so
 * the PostgreSQL connection string is handed to `PrismaPg` here instead of
 * being declared in `schema.prisma`. The CLI reads its own copy from
 * `prisma.config.ts`.
 *
 * The client is cached on `globalThis` outside production because `tsx watch`
 * re-evaluates this module on every save; without the cache each reload would
 * open a fresh pool and exhaust PostgreSQL's connection limit within a handful
 * of edits.
 */

type PrismaClientInstance = InstanceType<typeof PrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClientInstance;
};

function createPrismaClient(): PrismaClientInstance {
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    // Keep the pool small: a portfolio API is read-heavy and mostly served
    // from cache, and hosted Postgres plans cap connections aggressively.
    max: isProduction ? 10 : 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  return new PrismaClient({
    adapter,
    log: isDevelopment ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClientInstance = globalForPrisma.prisma ?? createPrismaClient();

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  // `$connect()` alone is not a real check: with a driver adapter Prisma
  // establishes the connection lazily, so it resolves even when PostgreSQL is
  // unreachable. Issuing a trivial query is what actually proves the database
  // is there, which is what the caller is relying on before it starts
  // listening.
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  logger.info("Database connection established");
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info("Database connection closed");
}

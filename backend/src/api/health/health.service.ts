import { env, githubConfigured, spotifyConfigured } from "@/config/env";
import { prisma } from "@/lib/prisma";

export interface HealthReport {
  status: "ok" | "degraded";
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  checks: {
    database: { ok: boolean; latencyMs: number | null; message?: string };
  };
  integrations: {
    github: { configured: boolean };
    spotify: { configured: boolean };
  };
}

/**
 * Liveness plus a real dependency check.
 *
 * A missing integration credential is reported but does not mark the service
 * unhealthy — the portfolio is designed to run with those sections degraded.
 * Only a database failure downgrades the status.
 */
export async function getHealthReport(): Promise<HealthReport> {
  const startedAt = process.hrtime.bigint();
  let databaseOk = false;
  let message: string | undefined;

  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseOk = true;
  } catch (error) {
    message = error instanceof Error ? error.message : "Unknown database error";
  }

  const latencyMs = databaseOk ? Number((process.hrtime.bigint() - startedAt) / 1_000_000n) : null;

  return {
    status: databaseOk ? "ok" : "degraded",
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      database: { ok: databaseOk, latencyMs, ...(message ? { message } : {}) },
    },
    integrations: {
      github: { configured: githubConfigured },
      spotify: { configured: spotifyConfigured },
    },
  };
}

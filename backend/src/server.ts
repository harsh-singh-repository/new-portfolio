import type { Server } from "node:http";

import { createApp } from "@/app";
import { env, githubConfigured, spotifyConfigured } from "@/config/env";
import { logger } from "@/config/logger";
import { connectDatabase, disconnectDatabase } from "@/lib/prisma";

/**
 * Process entry point.
 *
 * Boots only after the database connection is verified, and shuts down
 * gracefully: stop accepting connections, drain in-flight requests, close the
 * pool, then exit.
 */
async function start(): Promise<void> {
  try {
    await connectDatabase();
  } catch (error) {
    logger.fatal(
      { err: error instanceof Error ? error.message : error },
      "Could not connect to the database. Is PostgreSQL running and DATABASE_URL correct?",
    );
    process.exit(1);
  }

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        corsOrigins: env.CORS_ORIGINS,
        integrations: { github: githubConfigured, spotify: spotifyConfigured },
      },
      `API listening on http://localhost:${env.PORT}`,
    );

    if (!githubConfigured) {
      logger.warn(
        "GitHub integration is not configured — those endpoints will report NOT_CONFIGURED.",
      );
    }
    if (!spotifyConfigured) {
      logger.warn(
        "Spotify integration is not configured — those endpoints will report NOT_CONFIGURED.",
      );
    }
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    void (async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info({ signal }, "Shutting down");

      // Force exit if draining stalls, so a hung socket cannot block a deploy.
      const forceExit = setTimeout(() => {
        logger.error("Graceful shutdown timed out; forcing exit");
        process.exit(1);
      }, 10_000);
      forceExit.unref();

      await new Promise<void>((resolve) => server.close(() => resolve()));
      await disconnectDatabase();
      clearTimeout(forceExit);
      process.exit(0);
    })();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "Unhandled promise rejection");
    shutdown("unhandledRejection");
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ err: { message: error.message, stack: error.stack } }, "Uncaught exception");
    shutdown("uncaughtException");
  });
}

void start();

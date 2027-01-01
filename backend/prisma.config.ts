import "dotenv/config";

import { defineConfig, env } from "prisma/config";

/**
 * Prisma CLI configuration.
 *
 * As of Prisma 7 the datasource URL no longer lives in `schema.prisma`. Migrate
 * and Introspect read it from here, while the runtime client gets its
 * connection through the `pg` driver adapter in `src/lib/prisma.ts`.
 *
 * `env()` throws a descriptive error when the variable is missing, so a
 * forgotten `DATABASE_URL` fails at the CLI rather than mid-migration.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",

  datasource: {
    url: env("DATABASE_URL"),
  },

  migrations: {
    path: "prisma/migrations",
    // The seed lives under `src/` so it compiles within `rootDir` and can use
    // the same `@/` path alias as the rest of the backend.
    seed: "tsx src/db/seed.ts",
  },
});

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Backend test configuration.
 *
 * Tests live beside the code they cover (`src/**\/*.test.ts`) rather than in a
 * parallel `test/` tree, so a module and its tests move together and an
 * untested file is visible in the directory listing.
 *
 * `tsconfig.build.json` excludes `*.test.ts`, so none of this reaches `dist/`.
 */
export default defineConfig({
  resolve: {
    // Mirrors the `@/*` path mapping in tsconfig.json. Declared here rather
    // than via a tsconfig-paths plugin to avoid the extra dependency — there
    // is exactly one alias to keep in step.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    /**
     * `src/config/env.ts` validates the environment at import time and calls
     * `process.exit(1)` when it is invalid — which in a test run would kill the
     * worker with no useful output. These values satisfy the schema so that
     * importing any module transitively depending on it just works.
     *
     * They are deliberately obvious fakes. No test connects to a database, and
     * nothing here is a credential.
     */
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/harsh_portfolio_test",
      JWT_SECRET: "test-jwt-secret-that-is-long-enough-to-pass-validation",
      // "silent" would be natural here but is not in the schema's enum, and an
      // invalid value exits the process.
      LOG_LEVEL: "fatal",
    },
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/**/*.test.ts", "src/db/**", "src/server.ts"],
    },
  },
});

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Frontend test configuration.
 *
 * The suite covers the pure, security-critical logic — the markdown pipeline,
 * the registry allowlist, preview-config validation and error normalization.
 * All of it is string- or data-in, string- or data-out, so the tests run in a
 * Node environment with no DOM and no rendering dependencies.
 */
export default defineConfig({
  resolve: {
    // Mirrors the `@/*` path mapping in tsconfig.json.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    /**
     * Shiki loads its grammars and themes on the first highlight, which
     * comfortably exceeds the 5s default. The cost is paid once per run, not
     * per test, so the generous ceiling only ever applies to whichever test
     * happens to go first.
     */
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      include: ["src/lib/**/*.ts", "src/registry/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    },
  },
});

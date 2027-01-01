import "dotenv/config";

import { z } from "zod";

/**
 * Backend environment contract.
 *
 * Validated once at import time so the process refuses to boot with a bad
 * configuration rather than failing on the first request that needs it.
 *
 * Integration credentials (GitHub, Spotify) are optional: the portfolio must
 * still run without them, degrading those sections to a fallback instead of
 * crashing. Each integration service checks `isConfigured` before calling out.
 */

const booleanish = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

    /** PostgreSQL connection string consumed by Prisma. */
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL is required")
      .refine(
        (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
        "DATABASE_URL must be a PostgreSQL connection string",
      ),

    /**
     * Comma-separated list of browser origins allowed to call this API.
     * Anything not listed is rejected by CORS — there is no wildcard.
     */
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:3000")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter((origin) => origin.length > 0),
      ),

    /** Signing key for admin session tokens. Must be long enough to be safe. */
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().default("7d"),

    SESSION_COOKIE_NAME: z.string().default("hks_admin_session"),
    /** Leave unset for localhost; set to the apex domain in production. */
    SESSION_COOKIE_DOMAIN: z.string().optional(),

    /** Credentials used by `prisma db seed` to create the first admin. */
    ADMIN_EMAIL: z.email().optional(),
    ADMIN_PASSWORD: z.string().min(12).optional(),
    ADMIN_NAME: z.string().optional(),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(8),

    /** Trust the first proxy hop so rate limiting sees real client IPs. */
    TRUST_PROXY: booleanish.default(false),

    // --- GitHub integration (optional) -------------------------------------
    GITHUB_USERNAME: z.string().optional(),
    GITHUB_TOKEN: z.string().optional(),

    // --- Spotify integration (optional) ------------------------------------
    SPOTIFY_CLIENT_ID: z.string().optional(),
    SPOTIFY_CLIENT_SECRET: z.string().optional(),
    SPOTIFY_REDIRECT_URI: z.url().optional(),

    /** Where to send the browser after the Spotify OAuth callback resolves. */
    SPOTIFY_POST_AUTH_REDIRECT: z.url().optional(),

    /** Cache lifetimes for proxied third-party data, in seconds. */
    CACHE_TTL_GITHUB: z.coerce.number().int().positive().default(900),
    CACHE_TTL_SPOTIFY_NOW_PLAYING: z.coerce.number().int().positive().default(20),
    CACHE_TTL_SPOTIFY_RECENT: z.coerce.number().int().positive().default(300),
  })
  .superRefine((value, ctx) => {
    if (
      value.NODE_ENV === "production" &&
      value.CORS_ORIGINS.some((o) => o.includes("localhost"))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGINS"],
        message: "CORS_ORIGINS must not include localhost in production",
      });
    }
  });

function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    // Printed with console because the logger itself depends on this module.
    console.error(`\nInvalid backend environment configuration:\n${details}\n`);
    console.error("Copy backend/.env.example to backend/.env and fill in the required values.\n");
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isDevelopment = env.NODE_ENV === "development";
export const isTest = env.NODE_ENV === "test";

/** Whether the GitHub integration has everything it needs to make requests. */
export const githubConfigured = Boolean(env.GITHUB_USERNAME && env.GITHUB_TOKEN);

/** Whether the Spotify OAuth app is configured. A refresh token is stored in
 *  the database once Harsh completes the authorization flow. */
export const spotifyConfigured = Boolean(
  env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET && env.SPOTIFY_REDIRECT_URI,
);

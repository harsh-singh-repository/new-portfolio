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

/**
 * Optional variable that treats blank as absent.
 *
 * A key left empty in `.env` (`GITHUB_TOKEN=`) arrives as `""`, which is
 * "present" as far as a plain `.optional()` is concerned. Without this, a
 * blank token would later be sent as an empty `Authorization` header instead
 * of the integration correctly reporting itself unconfigured.
 */
function optionalString(schema: z.ZodType<string> = z.string()) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema.optional(),
  );
}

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

    /**
     * Base64 of exactly 32 bytes, used to encrypt integration tokens at rest.
     * Optional: when unset a key is derived from JWT_SECRET via HKDF. Set it
     * explicitly so rotating the session secret does not invalidate every
     * stored OAuth token.
     */
    ENCRYPTION_KEY: optionalString(),

    SESSION_COOKIE_NAME: z.string().default("hks_admin_session"),
    /** Leave unset for localhost; set to the apex domain in production. */
    SESSION_COOKIE_DOMAIN: optionalString(),

    /**
     * Cookie SameSite policy.
     *
     * `lax` is correct and safest whenever the frontend and the API share a
     * registrable domain — including localhost:3000 and localhost:4000, since
     * SameSite ignores the port. Only drop to `none` when the API is on a
     * genuinely different site (a separate hosting domain), and note that
     * `none` requires HTTPS and leans entirely on the Origin check for CSRF.
     */
    SESSION_COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),

    /** Credentials used by `prisma db seed` to create the first admin. */
    ADMIN_EMAIL: optionalString(z.email()),
    ADMIN_PASSWORD: optionalString(z.string().min(12)),
    ADMIN_NAME: optionalString(),

    /**
     * Directory admin uploads are written to, relative to the backend root.
     * Local disk is fine for a single instance but does not survive an
     * ephemeral filesystem — see `src/lib/storage.ts`.
     */
    UPLOAD_DIR: z.string().default("uploads"),

    /** Max upload size in bytes. Defaults to 5 MB. */
    UPLOAD_MAX_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(5 * 1024 * 1024),

    /**
     * Absolute, publicly reachable base URL of this API.
     *
     * Used to build URLs for uploaded files. Required in production, where
     * `localhost` would be stored in the database and served to visitors.
     */
    PUBLIC_API_URL: optionalString(z.url()),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(8),

    /** Trust the first proxy hop so rate limiting sees real client IPs. */
    TRUST_PROXY: booleanish.default(false),

    // --- GitHub integration (optional) -------------------------------------
    GITHUB_USERNAME: optionalString(),
    GITHUB_TOKEN: optionalString(),

    // --- Spotify integration (optional) ------------------------------------
    SPOTIFY_CLIENT_ID: optionalString(),
    SPOTIFY_CLIENT_SECRET: optionalString(),
    SPOTIFY_REDIRECT_URI: optionalString(z.url()),

    /**
     * Where to send the browser after the Spotify OAuth callback resolves.
     * When unset, the callback renders its own confirmation page instead.
     */
    SPOTIFY_POST_AUTH_REDIRECT: optionalString(z.url()),

    /**
     * Gate for starting the Spotify OAuth flow.
     *
     * Without this, the authorize endpoint is open to the internet and anyone
     * could complete the flow with their own Spotify account — the callback
     * would then store their refresh token as the site's, hijacking the
     * now-playing widget. Required before authorization can be started.
     *
     * Phase 4 adds a signed-in admin session as an alternative to this token.
     */
    SPOTIFY_SETUP_TOKEN: optionalString(z.string().min(16)),

    /**
     * Whether anonymous visitors may drive playback from the mini player.
     *
     * Off by default, and that default is the important part. Only one Spotify
     * account is connected — Harsh's — so an open control endpoint does not let
     * visitors play their own music, it lets them pause and skip his, on
     * whatever device he is actually listening on, from anywhere, forever. With
     * this unset the player still renders for everyone, live, with the controls
     * shown as unavailable; a signed-in admin gets working transport.
     *
     * Turn it on only as a deliberate choice about a toy that strangers can
     * poke. Reads are public either way.
     */
    SPOTIFY_PUBLIC_CONTROLS: booleanish.default(false),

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

    // Without this, uploaded files would be stored with a localhost URL and
    // served to real visitors as broken images.
    if (value.NODE_ENV === "production" && !value.PUBLIC_API_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["PUBLIC_API_URL"],
        message: "PUBLIC_API_URL is required in production so upload URLs are reachable",
      });
    }
  });

/** Hostname of a URL, or null when it does not parse. */
function hostOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/**
 * Warn when the session cookie cannot reach the frontend's server-side guard.
 *
 * A `Set-Cookie` without a `Domain` attribute is *host-only*: a cookie set by
 * `api.example.com` is sent back to `api.example.com` and nowhere else. The
 * admin dashboard needs it somewhere else too — `frontend/src/proxy.ts` and
 * `getServerAdmin()` both read it from the request arriving at the *site*
 * origin. When the API is on its own hostname and `SESSION_COOKIE_DOMAIN` is
 * unset, sign-in succeeds, the cookie is stored, and every subsequent page
 * render still sees a signed-out visitor — so the dashboard redirects back to
 * the login form with no error anywhere.
 *
 * This is a warning rather than a boot failure because a reverse proxy that
 * serves the API under the site's own origin is a valid topology with
 * legitimately differing hostnames here.
 *
 * Nothing is logged in development: `localhost:3000` and `localhost:4000`
 * share a hostname, since cookies ignore the port.
 */
function warnOnUnreachableSessionCookie(value: z.infer<typeof envSchema>): void {
  if (value.NODE_ENV !== "production") return;
  if (value.SESSION_COOKIE_DOMAIN) return;

  const apiHost = hostOf(value.PUBLIC_API_URL);
  if (!apiHost) return;

  const siteHosts = value.CORS_ORIGINS.map(hostOf).filter((host): host is string => host !== null);
  if (siteHosts.length === 0 || siteHosts.includes(apiHost)) return;

  const shared = siteHosts.find(
    (host) => apiHost.endsWith(`.${host}`) || host.endsWith(`.${apiHost}`),
  );

  console.warn(
    `\nSESSION_COOKIE_DOMAIN is not set, but this API (${apiHost}) is on a different ` +
      `hostname than the site (${siteHosts.join(", ")}).\n` +
      `The session cookie will be host-only and the dashboard will redirect back to ` +
      `the login page after a successful sign-in.\n` +
      (shared
        ? `Both share the parent domain "${shared}" — set SESSION_COOKIE_DOMAIN=.${shared}\n`
        : `These are different sites, so a cookie cannot span them. Serve the API under ` +
          `the site's origin, or move it to a subdomain of "${siteHosts[0]}".\n`),
  );
}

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

  warnOnUnreachableSessionCookie(result.data);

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

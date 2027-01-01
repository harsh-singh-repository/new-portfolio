import { z } from "zod";

/**
 * Validated frontend environment.
 *
 * Next.js inlines `NEXT_PUBLIC_*` at build time only when referenced as a
 * literal static property, which is why each key is spelled out below rather
 * than read from a loop or a dynamic index.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .url({ message: "NEXT_PUBLIC_API_URL must be an absolute URL, e.g. http://localhost:4000" })
    .transform(stripTrailingSlash),
  NEXT_PUBLIC_SITE_URL: z
    .url({ message: "NEXT_PUBLIC_SITE_URL must be an absolute URL, e.g. http://localhost:3000" })
    .transform(stripTrailingSlash),
});

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function parsePublicEnv() {
  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Invalid frontend environment configuration:\n${details}\n\n` +
        `Copy frontend/.env.example to frontend/.env.local and fill in the values.`,
    );
  }

  return result.data;
}

export const env = parsePublicEnv();

/**
 * Base URL the current execution context should use to reach the backend.
 *
 * On the server this prefers `API_INTERNAL_URL` when present, so SSR can talk
 * to the API over a private network while the browser uses the public URL.
 */
export function resolveApiBaseUrl(): string {
  if (typeof window === "undefined") {
    const internal = process.env.API_INTERNAL_URL;
    if (internal && internal.length > 0) {
      return stripTrailingSlash(internal);
    }
  }
  return env.NEXT_PUBLIC_API_URL;
}

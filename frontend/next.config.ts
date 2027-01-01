import type { NextConfig } from "next";

/**
 * Remote image hosts.
 *
 * The backend origin is derived from the API URL so that admin-uploaded media
 * (blog covers, project screenshots, profile image) is optimizable without
 * hardcoding a host. Third-party hosts are the two integrations we proxy.
 */
function remotePatterns(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
  const patterns: NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> = [
    // GitHub profile avatars and repository social images.
    { protocol: "https", hostname: "avatars.githubusercontent.com" },
    { protocol: "https", hostname: "raw.githubusercontent.com" },
    { protocol: "https", hostname: "api.harshx.dev" },
    // Spotify album artwork CDN.
    { protocol: "https", hostname: "i.scdn.co" },
  ];

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl) {
    try {
      const { protocol, hostname, port } = new URL(apiUrl);
      patterns.push({
        protocol: protocol.replace(":", "") as "http" | "https",
        hostname,
        ...(port ? { port } : {}),
      });
    } catch {
      // An unparseable API URL is surfaced by src/lib/env.ts at runtime;
      // next.config must not throw during build.
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,

  experimental: {
    /*
     * Rewrite `import { X } from "lucide-react"` to the single icon module.
     * Both packages are large barrel files re-exporting thousands of icons, so
     * without this a handful of icons pulls the barrel into the client graph.
     */
    optimizePackageImports: ["lucide-react", "@icons-pack/react-simple-icons"],
  },

  /*
   * Drop `X-Powered-By: Next.js`.
   *
   * Not a vulnerability on its own — but it names the framework and therefore
   * the CVE list worth trying, on every single response, in exchange for
   * nothing.
   */
  poweredByHeader: false,

  // `cacheComponents` (and the `partialPrefetching` that depends on it) is
  // intentionally off. It requires every dynamic read — including the
  // `cookies()` access the admin routes need — to sit behind an explicit cache
  // directive. We stream with ordinary Suspense boundaries instead, and can
  // revisit this as a Phase 10 optimization once the data layer has settled.

  images: {
    remotePatterns: remotePatterns(),
    // Portfolio imagery is mostly cards and avatars; these cover the layouts.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256, 384],
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Security headers that are safe to set globally. CSP is intentionally not
  // set here — it is defined once the component-preview sandbox exists so the
  // policy can be written against the real requirements.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

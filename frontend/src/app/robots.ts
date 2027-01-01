import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

/**
 * robots.txt.
 *
 * `/admin` is disallowed as a courtesy to crawlers, not as a security measure —
 * the dashboard is protected by `requireAuth` on the API and by the session
 * checks in front of the pages. A robots rule keeps it out of search results;
 * it is not what keeps anyone out of the data.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}

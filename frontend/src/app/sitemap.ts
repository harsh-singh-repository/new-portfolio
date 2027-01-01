import type { MetadataRoute } from "next";

import { fetchAllBlogsOnServer } from "@/lib/api/blogs";
import { fetchAllComponentsOnServer } from "@/lib/api/components";
import { siteConfig } from "@/lib/site-config";

/**
 * sitemap.xml.
 *
 * Built from the live API, so publishing a post or project from the dashboard
 * puts it in the sitemap without a redeploy — the same property the rest of the
 * public site has.
 *
 * `/admin` is deliberately absent. It is behind authentication and already
 * carries `noindex`; listing it here would advertise it to crawlers for no
 * benefit.
 *
 * Individual projects are absent for a different reason: there is no
 * `/projects/[slug]` route. Project cards link straight out to their
 * repository and live site, so a per-project URL here would be a 404 in the
 * sitemap — worse than an omission.
 *
 * Every fetch used here resolves to an empty array rather than throwing when
 * the API is unreachable, so a backend outage degrades this to the static
 * routes instead of returning a 500 to the crawler.
 */

export const dynamic = "force-dynamic";

/** Routes that exist regardless of what is in the database. */
const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/projects", changeFrequency: "weekly", priority: 0.9 },
  { path: "/components", changeFrequency: "weekly", priority: 0.8 },
  { path: "/blog", changeFrequency: "daily", priority: 0.8 },
  { path: "/resume", changeFrequency: "monthly", priority: 0.6 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, components] = await Promise.all([
    fetchAllBlogsOnServer(),
    fetchAllComponentsOnServer(),
  ]);

  const url = (path: string) => `${siteConfig.url}${path}`;
  const now = new Date();

  return [
    ...STATIC_ROUTES.map((route) => ({
      url: url(route.path),
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),

    ...posts.map((post) => ({
      url: url(`/blog/${post.slug}`),
      // Published posts always carry a date; a scheduled one would not be in
      // this list at all, because the API withholds future-dated content.
      lastModified: post.publishedAt ? new Date(post.publishedAt) : now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),

    ...components.map((component) => ({
      url: url(`/components/${component.slug}`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}

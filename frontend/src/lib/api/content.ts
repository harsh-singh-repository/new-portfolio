import { cache } from "react";

import { request } from "@/lib/api-client";
import { fetchAllPages } from "@/lib/api/paginate";
import { CACHE_TAGS, PUBLIC_REVALIDATE_SECONDS } from "@/lib/cache-tags";
import { serverFetchOptional, serverFetchPageOptional, type ServerPage } from "@/lib/server-api";
import type { Profile, Project, SocialLink } from "@/types/content";

/**
 * Public content.
 *
 * Server reads are cached and tagged, and the admin dashboard purges the tag
 * on save so an edit is live on the next request.
 *
 * This replaces an earlier `no-store` policy. That policy was chosen because a
 * previous caching attempt let a saved edit stay invisible on the public site,
 * and it rested on the API's `s-maxage` being absorbed by "a CDN in front of
 * both apps" — which the deployed topology does not have. Server-side renders
 * call the API directly over the public internet, so nothing honoured those
 * headers and every page view paid the full round trip to a database in
 * another region.
 *
 * Two things make caching safe here where it was not before. Invalidation
 * lives in the shared mutation wrappers in `@/hooks/use-admin-*`, so it fires
 * for every mutation by construction rather than by remembering to add it; and
 * `PUBLIC_REVALIDATE_SECONDS` bounds the damage if it ever fails to fire.
 */

export interface ProfilePayload {
  profile: Profile;
  socialLinks: SocialLink[];
}

export function fetchProfile(): Promise<ProfilePayload> {
  return request<ProfilePayload>({ url: "/profile", method: "GET" });
}

export function fetchProjects(params?: { featured?: boolean }): Promise<Project[]> {
  return request<Project[]>({
    url: "/projects",
    method: "GET",
    params: { ...(params?.featured !== undefined ? { featured: params.featured } : {}) },
  });
}

/**
 * Server-side profile read. Never throws — the page must render regardless.
 *
 * Wrapped in `React.cache` so the several components that each legitimately
 * need the profile share one request per render. The homepage alone asks three
 * times: `generateMetadata`, the page body, and `SiteFooter` — and the footer
 * is in the shared layout, so *every* public page pays for it. This dedupes
 * within a single render, where the fetch cache dedupes across them.
 */
export const fetchProfileOnServer = cache(
  function fetchProfileOnServer(): Promise<ProfilePayload | null> {
    return serverFetchOptional<ProfilePayload>("/profile", {
      revalidate: PUBLIC_REVALIDATE_SECONDS,
      tags: [CACHE_TAGS.profile],
    });
  },
);

function projectsQuery(params?: { featured?: boolean; page?: number; pageSize?: number }): string {
  const search = new URLSearchParams();
  if (params?.featured !== undefined) search.set("featured", String(params.featured));
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.pageSize !== undefined) search.set("pageSize", String(params.pageSize));

  const query = search.toString();
  return query ? `?${query}` : "";
}

/** One page of projects, pagination metadata included. */
function fetchProjectsPageOnServer(params?: {
  featured?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<ServerPage<Project>> {
  return serverFetchPageOptional<Project>(`/projects${projectsQuery(params)}`, {
    revalidate: PUBLIC_REVALIDATE_SECONDS,
    tags: [CACHE_TAGS.projects],
  });
}

export async function fetchProjectsOnServer(params?: {
  featured?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<Project[]> {
  const { items } = await fetchProjectsPageOnServer(params);
  return items;
}

/**
 * Every published project, across all pages.
 *
 * The listing endpoint defaults to 12 per page, so the projects index and the
 * sitemap must walk the pages — calling the helper above once would silently
 * show only the first twelve.
 */
export function fetchAllProjectsOnServer(params?: { featured?: boolean }): Promise<Project[]> {
  return fetchAllPages((page, pageSize) =>
    fetchProjectsPageOnServer({ ...params, page, pageSize }),
  );
}

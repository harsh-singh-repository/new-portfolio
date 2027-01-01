import { request } from "@/lib/api-client";
import { fetchAllPages } from "@/lib/api/paginate";
import { serverFetchOptional } from "@/lib/server-api";
import type { Profile, Project, SocialLink } from "@/types/content";

/**
 * Public content.
 *
 * Server reads deliberately bypass the Next.js data cache.
 *
 * The obvious alternative — cache with a TTL and invalidate on save — was
 * tried and removed. It meant an edit saved in the dashboard could still be
 * invisible on the public site, which is the single most confusing outcome a
 * CMS can produce, and it made correctness depend on a tag-invalidation path
 * firing on every mutation.
 *
 * The cost of not caching here is one indexed Postgres query per page view,
 * on a personal portfolio. Pages remain fully server-rendered, so nothing
 * about SEO changes. At real traffic, the caching layer that matters is the
 * `s-maxage` the API already sets, which a CDN honours in front of both apps.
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

/** Server-side profile read. Never throws — the page must render regardless. */
export function fetchProfileOnServer(): Promise<ProfilePayload | null> {
  return serverFetchOptional<ProfilePayload>("/profile", { noStore: true });
}

export async function fetchProjectsOnServer(params?: {
  featured?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<Project[]> {
  const search = new URLSearchParams();
  if (params?.featured !== undefined) search.set("featured", String(params.featured));
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.pageSize !== undefined) search.set("pageSize", String(params.pageSize));

  const query = search.toString();
  const projects = await serverFetchOptional<Project[]>(`/projects${query ? `?${query}` : ""}`, {
    noStore: true,
  });

  return projects ?? [];
}

/**
 * Every published project, across all pages.
 *
 * The listing endpoint defaults to 12 per page, so the projects index and the
 * sitemap must walk the pages — calling the helper above once would silently
 * show only the first twelve.
 */
export function fetchAllProjectsOnServer(params?: { featured?: boolean }): Promise<Project[]> {
  return fetchAllPages((page, pageSize) => fetchProjectsOnServer({ ...params, page, pageSize }));
}

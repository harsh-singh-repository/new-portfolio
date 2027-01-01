/**
 * Cache tags for public content reads.
 *
 * Shared by the server readers (which attach them) and the revalidation
 * endpoint (which purges them), so the two cannot drift apart into the failure
 * mode where a save purges a tag nothing was ever stored under.
 *
 * Deliberately coarse — one tag per content type, not one per slug. Editing a
 * post purges every blog page rather than just that post's. On a site this size
 * the extra regeneration is free, and the alternative invites exactly the bug
 * this is meant to prevent: a detail page keyed by a slug that changed, or a
 * listing nobody remembered to purge alongside the item it lists.
 */
export const CACHE_TAGS = {
  /** `/profile` — also covers social links, which ship in the same payload. */
  profile: "profile",
  projects: "projects",
  blogs: "blogs",
  components: "components",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export const ALL_CACHE_TAGS: readonly CacheTag[] = Object.values(CACHE_TAGS);

/**
 * Backstop TTL, in seconds.
 *
 * On-demand revalidation is what makes an edit appear immediately; this is the
 * floor under it. If an invalidation ever fails to fire — the request is
 * dropped, the admin's tab closes mid-flight — the stale window is bounded by
 * this rather than lasting until the next deploy.
 */
export const PUBLIC_REVALIDATE_SECONDS = 300;

export function isCacheTag(value: unknown): value is CacheTag {
  return typeof value === "string" && (ALL_CACHE_TAGS as readonly string[]).includes(value);
}

import type { CacheTag } from "@/lib/cache-tags";

/**
 * Purge cached public content after a successful admin mutation.
 *
 * Calls the Next route handler on this same origin rather than the API, since
 * the cache being purged is Next's own. The session cookie rides along as a
 * same-origin credential — the same mechanism the admin dashboard already
 * relies on to authenticate its server-rendered pages.
 *
 * Failure is reported, not thrown. By the time this runs the mutation has
 * already succeeded, so rejecting here would show the admin a failed save that
 * in fact persisted — the more misleading of the two outcomes. A purge that
 * does not land leaves the public site stale only until the backstop TTL in
 * `@/lib/cache-tags` lapses.
 */
export async function revalidatePublicContent(tags: readonly CacheTag[]): Promise<boolean> {
  try {
    const response = await fetch("/api/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ tags }),
    });

    if (!response.ok) {
      console.warn(
        `Saved, but the public cache was not purged (HTTP ${response.status}). The change appears once the cache expires.`,
      );
      return false;
    }

    return true;
  } catch {
    console.warn(
      "Saved, but the public cache could not be reached. The change appears once the cache expires.",
    );
    return false;
  }
}

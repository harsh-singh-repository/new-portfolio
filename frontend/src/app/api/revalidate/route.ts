import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { getServerAdmin } from "@/lib/auth-server";
import { ALL_CACHE_TAGS, isCacheTag, type CacheTag } from "@/lib/cache-tags";

/**
 * Purge cached public content after an admin mutation.
 *
 * The public pages cache their reads by tag, which is what keeps a page view
 * from reaching the API at all. This is the other half of that: the dashboard
 * calls it on every successful save so the edit is live on the next request
 * rather than whenever the backstop TTL happens to lapse.
 *
 * Authenticated deliberately. Purging is cheap to ask for and expensive to
 * serve — an open endpoint here is a way to force every page to regenerate on
 * demand, which is a denial-of-service lever against the API behind it.
 * `getServerAdmin` verifies the session against the database rather than
 * trusting the cookie, so presenting a forged one fails.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const admin = await getServerAdmin();
  if (!admin) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Admin session required." } },
      { status: 401 },
    );
  }

  let tags: CacheTag[];
  try {
    const body: unknown = await request.json();
    const requested = (body as { tags?: unknown })?.tags;

    if (requested === undefined) {
      // No selection means "everything" — the safe default for a caller that
      // is not sure what its mutation touched.
      tags = [...ALL_CACHE_TAGS];
    } else if (Array.isArray(requested) && requested.every(isCacheTag)) {
      tags = requested;
    } else {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: `tags must be an array drawn from: ${ALL_CACHE_TAGS.join(", ")}.`,
          },
        },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_REQUEST", message: "Body must be JSON." } },
      { status: 400 },
    );
  }

  for (const tag of tags) {
    /*
     * `{ expire: 0 }` purges immediately, which is the entire point here — a
     * nonzero profile would leave the just-saved edit behind the old cached
     * copy for that long. (`updateTag` is the Server Action equivalent; this
     * is a route handler, so it does not apply.)
     */
    revalidateTag(tag, { expire: 0 });
  }

  return NextResponse.json({ success: true, data: { revalidated: tags } });
}

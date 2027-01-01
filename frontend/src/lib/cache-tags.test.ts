import { describe, expect, it } from "vitest";

import {
  ALL_CACHE_TAGS,
  CACHE_TAGS,
  isCacheTag,
  PUBLIC_REVALIDATE_SECONDS,
} from "@/lib/cache-tags";

describe("cache tags", () => {
  /**
   * `POST /api/revalidate` validates its body with `isCacheTag` and falls back
   * to `ALL_CACHE_TAGS` when no selection is given. A tag missing from either
   * is a tag that can be attached to a read but never purged — the silent
   * staleness this module exists to prevent.
   */
  it("exposes every declared tag through ALL_CACHE_TAGS", () => {
    expect([...ALL_CACHE_TAGS].sort()).toEqual(Object.values(CACHE_TAGS).sort());
  });

  it("accepts every declared tag", () => {
    for (const tag of Object.values(CACHE_TAGS)) {
      expect(isCacheTag(tag)).toBe(true);
    }
  });

  it("rejects anything that is not a declared tag", () => {
    for (const value of ["", "PROFILE", "blog", "../profile", null, undefined, 1, {}, ["blogs"]]) {
      expect(isCacheTag(value)).toBe(false);
    }
  });

  /**
   * The backstop only backstops if it is finite and shorter than "until the
   * next deploy" — the failure mode the previous no-store policy was chosen to
   * avoid.
   */
  it("keeps the backstop TTL bounded", () => {
    expect(PUBLIC_REVALIDATE_SECONDS).toBeGreaterThan(0);
    expect(PUBLIC_REVALIDATE_SECONDS).toBeLessThanOrEqual(3600);
  });
});

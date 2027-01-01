import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TtlCache } from "@/lib/cache";

/** A promise whose settlement this test controls, for single-flight checks. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("TtlCache", () => {
  let cache: TtlCache;

  beforeEach(() => {
    cache = new TtlCache();
    // The cache reads Date.now() only — it schedules no timers — so controlling
    // the clock is enough to test expiry without sleeping.
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("TTL", () => {
    it("calls the factory on a miss and returns its value", async () => {
      const factory = vi.fn().mockResolvedValue("fresh");

      await expect(cache.resolve("k", 60, factory)).resolves.toBe("fresh");
      expect(factory).toHaveBeenCalledOnce();
    });

    /** The point of the cache: a busy homepage is not one upstream call per visitor. */
    it("serves from memory inside the TTL window without calling the factory again", async () => {
      const factory = vi.fn().mockResolvedValue("fresh");

      await cache.resolve("k", 60, factory);
      vi.advanceTimersByTime(59_000);
      await expect(cache.resolve("k", 60, factory)).resolves.toBe("fresh");

      expect(factory).toHaveBeenCalledOnce();
    });

    it("re-fetches once the TTL has elapsed", async () => {
      const factory = vi.fn().mockResolvedValueOnce("first").mockResolvedValueOnce("second");

      await expect(cache.resolve("k", 60, factory)).resolves.toBe("first");
      vi.advanceTimersByTime(60_001);
      await expect(cache.resolve("k", 60, factory)).resolves.toBe("second");

      expect(factory).toHaveBeenCalledTimes(2);
    });

    it("keys entries separately", async () => {
      await cache.resolve("a", 60, () => Promise.resolve("value-a"));
      await cache.resolve("b", 60, () => Promise.resolve("value-b"));

      expect(cache.peek("a")?.value).toBe("value-a");
      expect(cache.peek("b")?.value).toBe("value-b");
    });
  });

  /**
   * Single-flight is the half of this cache that protects a rate limit. Without
   * it, N simultaneous visitors on a cold cache produce N upstream calls — the
   * thundering herd that burns a quota precisely when traffic arrives.
   */
  describe("single-flight", () => {
    it("makes exactly one upstream call when several requests miss at once", async () => {
      const gate = deferred<string>();
      const factory = vi.fn().mockReturnValue(gate.promise);

      const waiters = [
        cache.resolve("k", 60, factory),
        cache.resolve("k", 60, factory),
        cache.resolve("k", 60, factory),
      ];

      expect(factory).toHaveBeenCalledOnce();

      gate.resolve("shared");
      await expect(Promise.all(waiters)).resolves.toEqual(["shared", "shared", "shared"]);
    });

    it("does not conflate different keys", async () => {
      const a = deferred<string>();
      const b = deferred<string>();

      const first = cache.resolve("a", 60, () => a.promise);
      const second = cache.resolve("b", 60, () => b.promise);

      a.resolve("value-a");
      b.resolve("value-b");

      await expect(first).resolves.toBe("value-a");
      await expect(second).resolves.toBe("value-b");
    });

    /** A failed call must not poison the key: the next request has to retry. */
    it("clears the in-flight slot after a failure so the next call retries", async () => {
      const factory = vi
        .fn()
        .mockRejectedValueOnce(new Error("upstream down"))
        .mockResolvedValueOnce("recovered");

      await expect(cache.resolve("k", 60, factory)).rejects.toThrow("upstream down");
      await expect(cache.resolve("k", 60, factory)).resolves.toBe("recovered");

      expect(factory).toHaveBeenCalledTimes(2);
    });

    it("clears the in-flight slot after success", async () => {
      const factory = vi.fn().mockResolvedValue("value");

      await cache.resolve("k", 60, factory);
      vi.advanceTimersByTime(60_001);
      await cache.resolve("k", 60, factory);

      expect(factory).toHaveBeenCalledTimes(2);
    });
  });

  /**
   * What keeps the now-playing widget showing the last known track through a
   * brief Spotify outage rather than collapsing to an error state.
   */
  describe("staleOnError", () => {
    it("returns an expired value when the factory throws", async () => {
      const factory = vi
        .fn()
        .mockResolvedValueOnce("last-known")
        .mockRejectedValueOnce(new Error("upstream down"));

      await cache.resolve("k", 20, factory, { staleOnError: true });
      vi.advanceTimersByTime(20_001);

      await expect(cache.resolve("k", 20, factory, { staleOnError: true })).resolves.toBe(
        "last-known",
      );
    });

    it("propagates the error when there is nothing cached to fall back to", async () => {
      const factory = vi.fn().mockRejectedValue(new Error("upstream down"));

      await expect(cache.resolve("k", 20, factory, { staleOnError: true })).rejects.toThrow(
        "upstream down",
      );
    });

    it("propagates the error when staleOnError is not requested", async () => {
      const factory = vi
        .fn()
        .mockResolvedValueOnce("last-known")
        .mockRejectedValueOnce(new Error("upstream down"));

      await cache.resolve("k", 20, factory);
      vi.advanceTimersByTime(20_001);

      await expect(cache.resolve("k", 20, factory)).rejects.toThrow("upstream down");
    });
  });

  describe("peek", () => {
    it("returns null for an unknown key", () => {
      expect(cache.peek("missing")).toBeNull();
    });

    it("reports freshness without triggering a fetch", async () => {
      const factory = vi.fn().mockResolvedValue("value");
      await cache.resolve("k", 60, factory);

      expect(cache.peek("k")).toEqual({ value: "value", expired: false });

      vi.advanceTimersByTime(60_001);
      expect(cache.peek("k")).toEqual({ value: "value", expired: true });

      expect(factory).toHaveBeenCalledOnce();
    });
  });

  describe("set", () => {
    it("primes a value that resolve then serves without a factory call", async () => {
      const factory = vi.fn().mockResolvedValue("from-factory");
      cache.set("k", "primed", 60);

      await expect(cache.resolve("k", 60, factory)).resolves.toBe("primed");
      expect(factory).not.toHaveBeenCalled();
    });
  });

  describe("invalidate", () => {
    it("drops a single key by default, leaving similar keys alone", () => {
      cache.set("github:profile", 1, 60);
      cache.set("github:repos", 2, 60);

      cache.invalidate("github:profile");

      expect(cache.peek("github:profile")).toBeNull();
      expect(cache.peek("github:repos")?.value).toBe(2);
    });

    it("drops every key sharing a prefix when asked", () => {
      cache.set("github:profile", 1, 60);
      cache.set("github:repos", 2, 60);
      cache.set("spotify:now", 3, 60);

      cache.invalidate("github:", { prefix: true });

      expect(cache.peek("github:profile")).toBeNull();
      expect(cache.peek("github:repos")).toBeNull();
      expect(cache.peek("spotify:now")?.value).toBe(3);
    });

    it("is a no-op for an unknown key", () => {
      expect(() => {
        cache.invalidate("missing");
      }).not.toThrow();
    });
  });

  describe("clear", () => {
    it("empties the cache", () => {
      cache.set("a", 1, 60);
      cache.set("b", 2, 60);

      cache.clear();

      expect(cache.peek("a")).toBeNull();
      expect(cache.peek("b")).toBeNull();
    });
  });
});

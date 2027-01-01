import { logger } from "@/config/logger";

/**
 * In-memory TTL cache with single-flight.
 *
 * Two jobs, both about protecting the upstream API:
 *
 *  1. TTL — repeated requests inside the window are served from memory, so a
 *     busy homepage does not translate into one Spotify call per visitor.
 *  2. Single-flight — when N requests miss simultaneously, exactly one upstream
 *     call is made and all N await it. Without this, a cold cache under load
 *     produces a thundering herd that is precisely what burns a rate limit.
 *
 * Deliberately in-process: this runs as a single API instance, and the data is
 * cheap to re-fetch. Scaling horizontally would mean moving this to Redis;
 * the interface is narrow enough that the swap is contained.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  /** Keys with an upstream call currently in flight. */
  private readonly inFlight = new Map<string, Promise<unknown>>();

  /**
   * Return the cached value, or produce it with `factory`.
   *
   * `staleOnError` returns an expired value when the factory throws, which is
   * what keeps the widget showing the last known track through a brief
   * upstream outage instead of collapsing to an error state.
   */
  async resolve<T>(
    key: string,
    ttlSeconds: number,
    factory: () => Promise<T>,
    options: { staleOnError?: boolean } = {},
  ): Promise<T> {
    const now = Date.now();
    const entry = this.store.get(key) as CacheEntry<T> | undefined;

    if (entry && entry.expiresAt > now) {
      return entry.value;
    }

    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const pending = factory()
      .then((value) => {
        this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
        return value;
      })
      .catch((error: unknown) => {
        if (options.staleOnError && entry) {
          logger.warn(
            { key, err: error instanceof Error ? error.message : error },
            "Upstream call failed; serving stale cached value",
          );
          return entry.value;
        }
        throw error;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, pending);
    return pending;
  }

  /** Read without triggering a fetch. Returns expired entries too. */
  peek<T>(key: string): { value: T; expired: boolean } | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    return { value: entry.value, expired: entry.expiresAt <= Date.now() };
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  /** Drop one key, or every key sharing a prefix. */
  invalidate(keyOrPrefix: string, { prefix = false } = {}): void {
    if (!prefix) {
      this.store.delete(keyOrPrefix);
      return;
    }
    for (const key of this.store.keys()) {
      if (key.startsWith(keyOrPrefix)) this.store.delete(key);
    }
  }

  clear(): void {
    this.store.clear();
  }
}

/** Shared instance used by the integration services. */
export const cache = new TtlCache();

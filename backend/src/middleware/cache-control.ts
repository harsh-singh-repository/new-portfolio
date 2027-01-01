import type { RequestHandler } from "express";

/**
 * Cache headers for public, cacheable GET responses.
 *
 * `max-age=0` keeps browsers revalidating — a visitor should see an edited
 * project immediately — while `s-maxage` lets a CDN or reverse proxy absorb
 * the traffic. `stale-while-revalidate` means a cache refresh never makes a
 * visitor wait.
 *
 * Only applied to endpoints that return the same bytes to everyone. Anything
 * behind authentication must stay `no-store`.
 */
export function publicCache(seconds: number, staleSeconds = seconds * 2): RequestHandler {
  const value = `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`;

  return (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD") {
      res.setHeader("Cache-Control", value);
    }
    next();
  };
}

/** Explicitly forbid caching. Used for authenticated and admin responses. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  next();
};

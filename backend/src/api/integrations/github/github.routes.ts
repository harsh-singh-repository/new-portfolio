import { Router } from "express";

import {
  contributions,
  profile,
  repositories,
  summary,
} from "@/api/integrations/github/github.controller";
import { publicCache } from "@/middleware/cache-control";
import { integrationLimiter } from "@/middleware/rate-limit";

export const githubRouter: Router = Router();

/**
 * GitHub activity changes slowly, so these carry a long shared cache on top
 * of the in-process TTL. Two layers is deliberate: the process cache protects
 * GitHub's rate limit, the HTTP cache protects this server.
 */
githubRouter.get("/profile", integrationLimiter, publicCache(600, 1800), profile);
githubRouter.get("/repositories", integrationLimiter, publicCache(600, 1800), repositories);
githubRouter.get("/contributions", integrationLimiter, publicCache(900, 3600), contributions);

/** Everything the homepage needs in one request. */
githubRouter.get("/summary", integrationLimiter, publicCache(600, 1800), summary);

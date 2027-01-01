import { Router } from "express";

import { healthRouter } from "@/api/health/health.routes";

/**
 * Root API router, mounted at `/api`.
 *
 * Feature routers are registered here as each phase lands:
 *   Phase 4 — /auth
 *   Phase 5 — /profile, /projects, /social-links, /admin/*
 *   Phase 6 — /blogs
 *   Phase 7 — /components
 *   Phase 8 — /integrations/github
 *   Phase 9 — /integrations/spotify
 */
export const apiRouter: Router = Router();

apiRouter.use("/health", healthRouter);

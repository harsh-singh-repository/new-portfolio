import { Router } from "express";

import { adminRouter } from "@/api/admin/admin.routes";
import { authRouter } from "@/api/auth/auth.routes";
import { blogsRouter } from "@/api/blogs/blogs.routes";
import { componentsRouter } from "@/api/components/components.routes";
import { healthRouter } from "@/api/health/health.routes";
import { githubRouter } from "@/api/integrations/github/github.routes";
import { spotifyRouter } from "@/api/integrations/spotify/spotify.routes";
import { profileRouter } from "@/api/profile/profile.routes";
import { projectsRouter } from "@/api/projects/projects.routes";
import { attachAdmin } from "@/middleware/auth";

/**
 * Root API router, mounted at `/api`.
 *
 * `attachAdmin` runs for every request and populates `req.admin` when a valid
 * session cookie is present. It never rejects — routes decide for themselves
 * whether a session is required — which lets endpoints like the Spotify
 * authorize flow accept either an admin session or a setup token.
 *
 * Still to come:
 *   Phase 5 — /admin/profile, /admin/projects, /admin/social-links
 *   Phase 6 — /admin/blogs
 *   Phase 7 — /admin/components
 *   Phase 8 — /integrations/github
 */
export const apiRouter: Router = Router();

apiRouter.use(attachAdmin);

// Public
apiRouter.use("/health", healthRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/blogs", blogsRouter);
apiRouter.use("/components", componentsRouter);
apiRouter.use("/integrations/spotify", spotifyRouter);
apiRouter.use("/integrations/github", githubRouter);

// Authenticated
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);

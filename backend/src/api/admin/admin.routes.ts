import { Router } from "express";

import { integrations, overview } from "@/api/admin/admin.controller";
import { adminBlogsRouter } from "@/api/admin/blogs/blogs.admin.routes";
import { adminComponentsRouter } from "@/api/admin/components/components.admin.routes";
import {
  adminProfileRouter,
  adminSocialLinksRouter,
} from "@/api/admin/profile/profile.admin.routes";
import { adminProjectsRouter } from "@/api/admin/projects/projects.admin.routes";
import { adminUploadsRouter } from "@/api/admin/uploads/uploads.routes";
import { requireAuth } from "@/middleware/auth";
import { noStore } from "@/middleware/cache-control";
import { requireTrustedOrigin } from "@/middleware/origin-check";

/**
 * Admin API.
 *
 * Every route under this router is authenticated and uncacheable. The guards
 * are applied with `use()` at the top rather than per route, so a route added
 * later cannot be published unprotected by forgetting to repeat them.
 *
 * Feature CRUD for blogs and components mounts here in Phases 6 and 7.
 */
export const adminRouter: Router = Router();

adminRouter.use(noStore);
adminRouter.use(requireTrustedOrigin);
adminRouter.use(requireAuth);

adminRouter.get("/overview", overview);
adminRouter.get("/integrations", integrations);

adminRouter.use("/profile", adminProfileRouter);
adminRouter.use("/social-links", adminSocialLinksRouter);
adminRouter.use("/projects", adminProjectsRouter);
adminRouter.use("/blogs", adminBlogsRouter);
adminRouter.use("/components", adminComponentsRouter);
adminRouter.use("/uploads", adminUploadsRouter);

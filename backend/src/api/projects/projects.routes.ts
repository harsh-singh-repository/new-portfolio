import { Router } from "express";

import { getProjectBySlug, listProjects } from "@/api/projects/projects.controller";
import { listProjectsQuerySchema, projectSlugParamsSchema } from "@/api/projects/projects.schema";
import { publicCache } from "@/middleware/cache-control";
import { validate } from "@/middleware/validate";

export const projectsRouter: Router = Router();

projectsRouter.get(
  "/",
  publicCache(120),
  validate({ query: listProjectsQuerySchema }),
  listProjects,
);

projectsRouter.get(
  "/:slug",
  publicCache(120),
  validate({ params: projectSlugParamsSchema }),
  getProjectBySlug,
);

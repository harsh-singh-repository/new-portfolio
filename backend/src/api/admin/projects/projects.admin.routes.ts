import { Router } from "express";

import {
  create,
  getOne,
  list,
  remove,
  reorder,
  update,
} from "@/api/admin/projects/projects.admin.controller";
import {
  createProjectSchema,
  listAdminProjectsQuerySchema,
  projectIdParamsSchema,
  reorderProjectsSchema,
  updateProjectSchema,
} from "@/api/admin/projects/projects.admin.schema";
import { validate } from "@/middleware/validate";

/**
 * Mounted under the admin router, which already applies `noStore`,
 * `requireTrustedOrigin` and `requireAuth` to everything beneath it.
 */
export const adminProjectsRouter: Router = Router();

adminProjectsRouter.get("/", validate({ query: listAdminProjectsQuerySchema }), list);
adminProjectsRouter.post("/", validate({ body: createProjectSchema }), create);

// Declared before "/:id" so "reorder" is not captured as an id.
adminProjectsRouter.patch("/reorder", validate({ body: reorderProjectsSchema }), reorder);

adminProjectsRouter.get("/:id", validate({ params: projectIdParamsSchema }), getOne);
adminProjectsRouter.patch(
  "/:id",
  validate({ params: projectIdParamsSchema, body: updateProjectSchema }),
  update,
);
adminProjectsRouter.delete("/:id", validate({ params: projectIdParamsSchema }), remove);

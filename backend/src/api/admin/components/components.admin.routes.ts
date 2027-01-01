import { Router } from "express";

import {
  create,
  getOne,
  list,
  remove,
  update,
} from "@/api/admin/components/components.admin.controller";
import {
  componentIdParamsSchema,
  createComponentSchema,
  listAdminComponentsQuerySchema,
  updateComponentSchema,
} from "@/api/admin/components/components.admin.schema";
import { validate } from "@/middleware/validate";

/** Mounted under the admin router, which already enforces auth and no-store. */
export const adminComponentsRouter: Router = Router();

adminComponentsRouter.get("/", validate({ query: listAdminComponentsQuerySchema }), list);
adminComponentsRouter.post("/", validate({ body: createComponentSchema }), create);
adminComponentsRouter.get("/:id", validate({ params: componentIdParamsSchema }), getOne);
adminComponentsRouter.patch(
  "/:id",
  validate({ params: componentIdParamsSchema, body: updateComponentSchema }),
  update,
);
adminComponentsRouter.delete("/:id", validate({ params: componentIdParamsSchema }), remove);

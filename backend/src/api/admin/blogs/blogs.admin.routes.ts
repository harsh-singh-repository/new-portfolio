import { Router } from "express";

import {
  create,
  getOne,
  list,
  remove,
  tags,
  update,
} from "@/api/admin/blogs/blogs.admin.controller";
import {
  blogIdParamsSchema,
  createBlogSchema,
  listAdminBlogsQuerySchema,
  updateBlogSchema,
} from "@/api/admin/blogs/blogs.admin.schema";
import { validate } from "@/middleware/validate";

/** Mounted under the admin router, which already enforces auth and no-store. */
export const adminBlogsRouter: Router = Router();

adminBlogsRouter.get("/", validate({ query: listAdminBlogsQuerySchema }), list);
adminBlogsRouter.post("/", validate({ body: createBlogSchema }), create);

// Declared before "/:id" so "tags" is not captured as an id.
adminBlogsRouter.get("/tags", tags);

adminBlogsRouter.get("/:id", validate({ params: blogIdParamsSchema }), getOne);
adminBlogsRouter.patch(
  "/:id",
  validate({ params: blogIdParamsSchema, body: updateBlogSchema }),
  update,
);
adminBlogsRouter.delete("/:id", validate({ params: blogIdParamsSchema }), remove);

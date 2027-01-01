import { Router } from "express";

import {
  getComponentBySlug,
  getComponentCategories,
  getComponentRelated,
  listComponents,
} from "@/api/components/components.controller";
import {
  componentSlugParamsSchema,
  listComponentsQuerySchema,
} from "@/api/components/components.schema";
import { publicCache } from "@/middleware/cache-control";
import { validate } from "@/middleware/validate";

export const componentsRouter: Router = Router();

componentsRouter.get(
  "/",
  publicCache(120),
  validate({ query: listComponentsQuerySchema }),
  listComponents,
);

// Declared before "/:slug" so "categories" is not matched as a slug.
componentsRouter.get("/categories", publicCache(300), getComponentCategories);

componentsRouter.get(
  "/:slug",
  publicCache(120),
  validate({ params: componentSlugParamsSchema }),
  getComponentBySlug,
);

componentsRouter.get(
  "/:slug/related",
  publicCache(300),
  validate({ params: componentSlugParamsSchema }),
  getComponentRelated,
);

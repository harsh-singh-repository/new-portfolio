import { Router } from "express";

import {
  getBlogBySlug,
  getBlogRelated,
  getBlogTags,
  listBlogs,
} from "@/api/blogs/blogs.controller";
import { blogSlugParamsSchema, listBlogsQuerySchema } from "@/api/blogs/blogs.schema";
import { publicCache } from "@/middleware/cache-control";
import { validate } from "@/middleware/validate";

export const blogsRouter: Router = Router();

blogsRouter.get("/", publicCache(120), validate({ query: listBlogsQuerySchema }), listBlogs);

// Declared before "/:slug", otherwise Express matches "tags" as a slug.
blogsRouter.get("/tags", publicCache(300), getBlogTags);

blogsRouter.get(
  "/:slug",
  publicCache(120),
  validate({ params: blogSlugParamsSchema }),
  getBlogBySlug,
);

blogsRouter.get(
  "/:slug/related",
  publicCache(300),
  validate({ params: blogSlugParamsSchema }),
  getBlogRelated,
);

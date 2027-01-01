import type { RequestHandler } from "express";

import type { BlogSlugParams, ListBlogsQuery } from "@/api/blogs/blogs.schema";
import {
  getPublishedPostBySlug,
  getRelatedPosts,
  listPublicTags,
  listPublishedPosts,
} from "@/api/blogs/blogs.service";
import { validatedParams, validatedQuery } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const listBlogs: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListBlogsQuery>(req);
  const { items, meta } = await listPublishedPosts(query);
  sendSuccess(res, items, { meta });
};

export const getBlogBySlug: RequestHandler = async (req, res) => {
  const { slug } = validatedParams<BlogSlugParams>(req);
  const post = await getPublishedPostBySlug(slug);
  sendSuccess(res, post);
};

export const getBlogRelated: RequestHandler = async (req, res) => {
  const { slug } = validatedParams<BlogSlugParams>(req);
  const related = await getRelatedPosts(slug);
  sendSuccess(res, related);
};

export const getBlogTags: RequestHandler = async (_req, res) => {
  const tags = await listPublicTags();
  sendSuccess(res, tags);
};

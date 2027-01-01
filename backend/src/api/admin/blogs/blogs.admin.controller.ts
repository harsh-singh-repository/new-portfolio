import type { RequestHandler } from "express";

import type {
  BlogIdParams,
  CreateBlogInput,
  ListAdminBlogsQuery,
  UpdateBlogInput,
} from "@/api/admin/blogs/blogs.admin.schema";
import {
  createBlog,
  deleteBlog,
  getAdminBlog,
  listAdminBlogs,
  listAdminTags,
  updateBlog,
} from "@/api/admin/blogs/blogs.admin.service";
import { validatedBody, validatedParams, validatedQuery } from "@/middleware/validate";
import { ApiError } from "@/utils/api-error";
import { sendSuccess } from "@/utils/api-response";

export const list: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListAdminBlogsQuery>(req);
  sendSuccess(res, await listAdminBlogs(query));
};

export const getOne: RequestHandler = async (req, res) => {
  const { id } = validatedParams<BlogIdParams>(req);
  sendSuccess(res, await getAdminBlog(id));
};

export const create: RequestHandler = async (req, res) => {
  if (!req.admin) throw ApiError.unauthorized();

  const input = validatedBody<CreateBlogInput>(req);
  // Authorship comes from the session, never from the request body.
  sendSuccess(res, await createBlog(input, req.admin.id), { status: 201 });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validatedParams<BlogIdParams>(req);
  const input = validatedBody<UpdateBlogInput>(req);
  sendSuccess(res, await updateBlog(id, input));
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validatedParams<BlogIdParams>(req);
  await deleteBlog(id);
  sendSuccess(res, { deleted: true });
};

export const tags: RequestHandler = async (_req, res) => {
  sendSuccess(res, await listAdminTags());
};

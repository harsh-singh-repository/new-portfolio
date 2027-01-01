import type { RequestHandler } from "express";

import type {
  CreateProjectInput,
  ListAdminProjectsQuery,
  ProjectIdParams,
  ReorderProjectsInput,
  UpdateProjectInput,
} from "@/api/admin/projects/projects.admin.schema";
import {
  createProject,
  deleteProject,
  getAdminProject,
  listAdminProjects,
  reorderProjects,
  updateProject,
} from "@/api/admin/projects/projects.admin.service";
import { validatedBody, validatedParams, validatedQuery } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const list: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListAdminProjectsQuery>(req);
  sendSuccess(res, await listAdminProjects(query));
};

export const getOne: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ProjectIdParams>(req);
  sendSuccess(res, await getAdminProject(id));
};

export const create: RequestHandler = async (req, res) => {
  const input = validatedBody<CreateProjectInput>(req);
  sendSuccess(res, await createProject(input), { status: 201 });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ProjectIdParams>(req);
  const input = validatedBody<UpdateProjectInput>(req);
  sendSuccess(res, await updateProject(id, input));
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ProjectIdParams>(req);
  await deleteProject(id);
  sendSuccess(res, { deleted: true });
};

export const reorder: RequestHandler = async (req, res) => {
  const input = validatedBody<ReorderProjectsInput>(req);
  await reorderProjects(input);
  sendSuccess(res, { reordered: true });
};

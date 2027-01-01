import type { RequestHandler } from "express";

import type {
  ComponentIdParams,
  CreateComponentInput,
  ListAdminComponentsQuery,
  UpdateComponentInput,
} from "@/api/admin/components/components.admin.schema";
import {
  createComponent,
  deleteComponent,
  getAdminComponent,
  listAdminComponents,
  updateComponent,
} from "@/api/admin/components/components.admin.service";
import { validatedBody, validatedParams, validatedQuery } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const list: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListAdminComponentsQuery>(req);
  sendSuccess(res, await listAdminComponents(query));
};

export const getOne: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ComponentIdParams>(req);
  sendSuccess(res, await getAdminComponent(id));
};

export const create: RequestHandler = async (req, res) => {
  const input = validatedBody<CreateComponentInput>(req);
  sendSuccess(res, await createComponent(input), { status: 201 });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ComponentIdParams>(req);
  const input = validatedBody<UpdateComponentInput>(req);
  sendSuccess(res, await updateComponent(id, input));
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validatedParams<ComponentIdParams>(req);
  await deleteComponent(id);
  sendSuccess(res, { deleted: true });
};

import type { RequestHandler } from "express";

import type { ComponentSlugParams, ListComponentsQuery } from "@/api/components/components.schema";
import {
  getPublishedComponentBySlug,
  getRelatedComponents,
  listComponentCategories,
  listPublishedComponents,
} from "@/api/components/components.service";
import { validatedParams, validatedQuery } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const listComponents: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListComponentsQuery>(req);
  const { items, meta } = await listPublishedComponents(query);
  sendSuccess(res, items, { meta });
};

export const getComponentBySlug: RequestHandler = async (req, res) => {
  const { slug } = validatedParams<ComponentSlugParams>(req);
  const component = await getPublishedComponentBySlug(slug);
  sendSuccess(res, component);
};

export const getComponentRelated: RequestHandler = async (req, res) => {
  const { slug } = validatedParams<ComponentSlugParams>(req);
  const related = await getRelatedComponents(slug);
  sendSuccess(res, related);
};

export const getComponentCategories: RequestHandler = async (_req, res) => {
  const categories = await listComponentCategories();
  sendSuccess(res, categories);
};

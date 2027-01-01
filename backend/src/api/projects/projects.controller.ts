import type { RequestHandler } from "express";

import { getPublishedProjectBySlug, listPublishedProjects } from "@/api/projects/projects.service";
import type { ListProjectsQuery, ProjectSlugParams } from "@/api/projects/projects.schema";
import { validatedParams, validatedQuery } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const listProjects: RequestHandler = async (req, res) => {
  const query = validatedQuery<ListProjectsQuery>(req);
  const { items, meta } = await listPublishedProjects(query);
  sendSuccess(res, items, { meta });
};

export const getProjectBySlug: RequestHandler = async (req, res) => {
  const { slug } = validatedParams<ProjectSlugParams>(req);
  const project = await getPublishedProjectBySlug(slug);
  sendSuccess(res, project);
};

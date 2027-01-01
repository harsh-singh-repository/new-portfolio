import type { RequestHandler } from "express";

import { getIntegrations, getOverview } from "@/api/admin/admin.service";
import { sendSuccess } from "@/utils/api-response";

export const overview: RequestHandler = async (_req, res) => {
  const stats = await getOverview();
  sendSuccess(res, stats);
};

export const integrations: RequestHandler = async (_req, res) => {
  const summaries = await getIntegrations();
  sendSuccess(res, summaries);
};

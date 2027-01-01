import type { RequestHandler } from "express";

import {
  getActivitySummary,
  getContributions,
  getProfile,
  getRepositories,
} from "@/api/integrations/github/github.service";
import { sendSuccess } from "@/utils/api-response";

/**
 * Public GitHub endpoints.
 *
 * `reason` is deliberately stripped from these responses: it can name a token
 * scope or a rate-limit window, which is diagnostic detail for the dashboard
 * rather than something to publish. The dashboard reads it from the
 * integration row instead.
 */

export const profile: RequestHandler = async (_req, res) => {
  const { status, profile: data } = await getProfile();
  sendSuccess(res, { status, profile: data });
};

export const repositories: RequestHandler = async (req, res) => {
  const raw = Number(req.query.limit ?? 0);
  const limit = Number.isFinite(raw) && raw > 0 ? Math.min(Math.trunc(raw), 50) : 0;

  const { status, repositories: all } = await getRepositories();
  sendSuccess(res, {
    status,
    repositories: limit > 0 ? all.slice(0, limit) : all,
  });
};

export const contributions: RequestHandler = async (_req, res) => {
  const { status, contributions: data } = await getContributions();
  sendSuccess(res, { status, contributions: data });
};

export const summary: RequestHandler = async (_req, res) => {
  const result = await getActivitySummary();
  sendSuccess(res, {
    status: result.status,
    profile: result.profile,
    contributions: result.contributions,
    // The homepage shows a handful; sending a hundred would be wasteful.
    repositories: result.repositories.slice(0, 6),
  });
};

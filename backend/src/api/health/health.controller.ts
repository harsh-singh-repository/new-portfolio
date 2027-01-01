import type { RequestHandler } from "express";

import { getHealthReport } from "@/api/health/health.service";
import { sendSuccess } from "@/utils/api-response";

/**
 * Express 5 forwards rejected promises from async handlers to the error
 * middleware automatically, so no asyncHandler wrapper is needed anywhere in
 * this codebase.
 */
export const getHealth: RequestHandler = async (_req, res) => {
  const report = await getHealthReport();
  sendSuccess(res, report, { status: report.status === "ok" ? 200 : 503 });
};

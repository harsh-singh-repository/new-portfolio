import type { RequestHandler } from "express";

import { ApiError } from "@/utils/api-error";

/** Convert unmatched routes into a 404 that flows through the error handler. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist.`));
};

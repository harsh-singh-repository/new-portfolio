import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { isProduction } from "@/config/env";
import { logger } from "@/config/logger";
import { ApiError, isApiError, type ValidationDetail } from "@/utils/api-error";
import { sendError } from "@/utils/api-response";

/** Flatten a Zod error into the envelope's `details` array. */
export function zodIssuesToDetails(error: ZodError): ValidationDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join(".") || "(root)",
    message: issue.message,
  }));
}

/**
 * Prisma surfaces failures as errors carrying a `P####` code. Matching on the
 * shape rather than importing the generated `Prisma` namespace keeps this
 * module independent of where the client is generated to.
 */
function prismaErrorToApiError(error: unknown): ApiError | null {
  if (typeof error !== "object" || error === null) return null;
  const candidate = error as { code?: unknown; meta?: { target?: unknown } };
  if (typeof candidate.code !== "string" || !/^P\d{4}$/.test(candidate.code)) return null;

  switch (candidate.code) {
    case "P2002": {
      const target = candidate.meta?.target;
      const fields = Array.isArray(target) ? target.map(String).join(", ") : undefined;
      return ApiError.conflict(
        fields ? `A record with this ${fields} already exists.` : "That record already exists.",
      );
    }
    case "P2025":
      return ApiError.notFound("The requested record does not exist.");
    case "P2003":
      return ApiError.badRequest("That change would break a related record.");
    case "P2000":
      return ApiError.badRequest("A provided value is too long for its field.");
    default:
      return null;
  }
}

/**
 * Terminal error handler.
 *
 * Operational errors are reported verbatim. Everything else is a bug: logged
 * with its stack and returned as an opaque 500 so internals never leak.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    const details = zodIssuesToDetails(error);
    logger.warn({ reqId: req.id, details }, "Request validation failed");
    sendError(res, {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Validation failed.",
      details,
    });
    return;
  }

  const prismaError = prismaErrorToApiError(error);
  if (prismaError) {
    logger.warn({ reqId: req.id, code: prismaError.code }, prismaError.message);
    sendError(res, {
      status: prismaError.statusCode,
      code: prismaError.code,
      message: prismaError.message,
    });
    return;
  }

  if (isApiError(error)) {
    const level = error.statusCode >= 500 ? "error" : "warn";
    logger[level]({ reqId: req.id, code: error.code, status: error.statusCode }, error.message);
    sendError(res, {
      status: error.statusCode,
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  logger.error(
    {
      reqId: req.id,
      err: error instanceof Error ? { message: error.message, stack: error.stack } : error,
      method: req.method,
      url: req.originalUrl,
    },
    "Unhandled error",
  );

  sendError(res, {
    status: 500,
    code: "INTERNAL_ERROR",
    message: isProduction
      ? "Something went wrong."
      : error instanceof Error
        ? error.message
        : "Something went wrong.",
  });
};

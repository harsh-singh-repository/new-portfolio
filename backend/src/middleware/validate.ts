import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";

import { ApiError } from "@/utils/api-error";
import { zodIssuesToDetails } from "@/middleware/error-handler";

/**
 * Request validation.
 *
 * Express 5 exposes `req.query` as a read-only getter, so parsed output cannot
 * be assigned back over the raw input the way it commonly was in Express 4.
 * Parsed values land on `req.validated` instead and are read through the typed
 * accessors below — which also means controllers can never accidentally read
 * the *unvalidated* value when a schema exists.
 */

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const validated: NonNullable<Request["validated"]> = {};

    for (const source of ["body", "query", "params"] as const) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = schema.safeParse(req[source]);
      if (!result.success) {
        next(ApiError.validation(`Invalid request ${source}.`, zodIssuesToDetails(result.error)));
        return;
      }
      validated[source] = result.data;
    }

    req.validated = validated;
    next();
  };
}

/**
 * Read a validated segment.
 *
 * Throws rather than returning `undefined` when the segment is missing, since
 * that can only mean the route forgot to register the matching schema — a
 * programming error, not a request error.
 */
function readValidated<TValue>(req: Request, source: "body" | "query" | "params"): TValue {
  const value = req.validated?.[source];
  if (value === undefined) {
    throw ApiError.internal(
      `Validated ${source} was read but no ${source} schema is registered on this route.`,
    );
  }
  return value as TValue;
}

export function validatedBody<TBody>(req: Request): TBody {
  return readValidated<TBody>(req, "body");
}

export function validatedQuery<TQuery>(req: Request): TQuery {
  return readValidated<TQuery>(req, "query");
}

export function validatedParams<TParams>(req: Request): TParams {
  return readValidated<TParams>(req, "params");
}

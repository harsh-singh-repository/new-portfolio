import type { Response } from "express";

import type { ValidationDetail } from "@/utils/api-error";

/**
 * The single response envelope used by every route.
 *
 * Keep in sync with `frontend/src/types/api.ts` — the client branches on
 * `success` rather than inspecting status codes.
 */

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessBody<TData> {
  success: true;
  data: TData;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ValidationDetail[];
  };
}

/** Send a success envelope. */
export function sendSuccess<TData>(
  res: Response,
  data: TData,
  options: { status?: number; meta?: PaginationMeta } = {},
): void {
  const body: ApiSuccessBody<TData> = { success: true, data };
  if (options.meta) body.meta = options.meta;
  res.status(options.status ?? 200).json(body);
}

/** Send an error envelope. Normally called only by the error handler. */
export function sendError(
  res: Response,
  params: { status: number; code: string; message: string; details?: ValidationDetail[] },
): void {
  const body: ApiErrorBody = {
    success: false,
    error: {
      code: params.code,
      message: params.message,
      ...(params.details ? { details: params.details } : {}),
    },
  };
  res.status(params.status).json(body);
}

/** Build pagination metadata from a total count and the requested window. */
export function buildPaginationMeta(params: {
  page: number;
  pageSize: number;
  total: number;
}): PaginationMeta {
  const { page, pageSize, total } = params;
  return {
    page,
    pageSize,
    total,
    totalPages: pageSize > 0 ? Math.ceil(total / pageSize) : 0,
  };
}

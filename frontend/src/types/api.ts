/**
 * Shape of every backend response.
 *
 * The backend guarantees this envelope for all routes including errors, so the
 * client can branch on `success` instead of inspecting status codes ad hoc.
 * Keep this file in sync with `backend/src/utils/api-response.ts`.
 */

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<TData> {
  success: true;
  data: TData;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    /** Stable machine-readable identifier, e.g. `VALIDATION_ERROR`. */
    code: string;
    /** Human-readable message safe to display. */
    message: string;
    /** Field-level validation issues, present only for validation failures. */
    details?: Array<{ path: string; message: string }>;
  };
}

export type ApiResponse<TData> = ApiSuccess<TData> | ApiErrorBody;

/** Paginated list payloads returned by collection endpoints. */
export interface Paginated<TItem> {
  items: TItem[];
  meta: PaginationMeta;
}

import type { ApiErrorBody } from "@/types/api";

/**
 * Normalized error thrown by every data-access helper in this app.
 *
 * Network failures, non-2xx responses and backend envelopes that report
 * `success: false` all surface as this one type, so UI error states never have
 * to distinguish an Axios error from a fetch rejection.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: ApiErrorBody["error"]["details"];

  constructor(params: {
    message: string;
    code: string;
    status: number;
    details?: ApiErrorBody["error"]["details"];
  }) {
    super(params.message);
    this.name = "ApiError";
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
  }

  /** True when the caller is unauthenticated and should be sent to login. */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** True when retrying is pointless because the request itself was invalid. */
  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  static network(message = "Could not reach the server."): ApiError {
    return new ApiError({ message, code: "NETWORK_ERROR", status: 0 });
  }

  static unknown(message = "Something went wrong."): ApiError {
    return new ApiError({ message, code: "UNKNOWN_ERROR", status: 500 });
  }
}

/** Narrow an unknown value to a backend error envelope. */
export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.success !== false) return false;
  const error = candidate.error;
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as Record<string, unknown>;
  return typeof code === "string" && typeof message === "string";
}

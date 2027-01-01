/**
 * Operational errors — failures that are expected, attributable to the request
 * and safe to describe to the caller.
 *
 * Anything thrown that is *not* an `ApiError` is treated as a bug by the error
 * handler: logged with a stack trace and reported to the client as a generic
 * 500, so internal details never leak.
 */

export interface ValidationDetail {
  path: string;
  message: string;
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ValidationDetail[];
  /** Marks this as a handled condition rather than an unexpected crash. */
  readonly isOperational = true;

  constructor(statusCode: number, code: string, message: string, details?: ValidationDetail[]) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, ApiError);
  }

  static badRequest(message = "Invalid request.", details?: ValidationDetail[]): ApiError {
    return new ApiError(400, "BAD_REQUEST", message, details);
  }

  static validation(message = "Validation failed.", details?: ValidationDetail[]): ApiError {
    return new ApiError(422, "VALIDATION_ERROR", message, details);
  }

  static unauthorized(message = "Authentication required."): ApiError {
    return new ApiError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "You do not have access to this resource."): ApiError {
    return new ApiError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Resource not found."): ApiError {
    return new ApiError(404, "NOT_FOUND", message);
  }

  static conflict(message = "That resource already exists."): ApiError {
    return new ApiError(409, "CONFLICT", message);
  }

  static tooManyRequests(message = "Too many requests. Please slow down."): ApiError {
    return new ApiError(429, "RATE_LIMITED", message);
  }

  static internal(message = "Something went wrong."): ApiError {
    return new ApiError(500, "INTERNAL_ERROR", message);
  }

  /** Upstream integration (GitHub, Spotify) failed or is unreachable. */
  static badGateway(message = "An upstream service is unavailable."): ApiError {
    return new ApiError(502, "UPSTREAM_ERROR", message);
  }

  /** An optional integration has not been configured with credentials yet. */
  static notConfigured(message = "This integration is not configured."): ApiError {
    return new ApiError(503, "NOT_CONFIGURED", message);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

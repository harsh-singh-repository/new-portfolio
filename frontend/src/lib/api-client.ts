import axios, { AxiosError, type AxiosRequestConfig, type AxiosInstance } from "axios";

import { resolveApiBaseUrl } from "@/lib/env";
import { ApiError, isApiErrorBody } from "@/lib/api-error";
import type { ApiResponse, PaginationMeta } from "@/types/api";

/**
 * Axios instance used for all browser-side traffic.
 *
 * `withCredentials` is required so the admin session cookie — which is
 * httpOnly and therefore invisible to JavaScript — rides along with requests
 * to the admin endpoints. The backend restricts CORS to this origin.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: `${resolveApiBaseUrl()}/api`,
  withCredentials: true,
  timeout: 15_000,
  headers: { "Content-Type": "application/json" },
});

/** Convert any Axios failure into an `ApiError`. */
function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof AxiosError) {
    const body: unknown = error.response?.data;

    if (isApiErrorBody(body)) {
      return new ApiError({
        message: body.error.message,
        code: body.error.code,
        status: error.response?.status ?? 500,
        details: body.error.details,
      });
    }

    if (!error.response) {
      return ApiError.network(
        error.code === "ECONNABORTED"
          ? "The request timed out. Please try again."
          : "Could not reach the server. Check that the API is running.",
      );
    }

    return new ApiError({
      message: error.message || "Request failed.",
      code: error.code ?? "HTTP_ERROR",
      status: error.response.status,
    });
  }

  return ApiError.unknown();
}

/**
 * Perform a request and unwrap the backend envelope.
 *
 * Returns `data` on success and throws `ApiError` otherwise, which is exactly
 * the contract TanStack Query expects from a query function.
 */
export async function request<TData>(config: AxiosRequestConfig): Promise<TData> {
  try {
    const response = await apiClient.request<ApiResponse<TData>>(config);
    const body = response.data;

    if (!body.success) {
      throw new ApiError({
        message: body.error.message,
        code: body.error.code,
        status: response.status,
        details: body.error.details,
      });
    }

    return body.data;
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * Same as `request`, but also returns pagination metadata from the envelope.
 */
export async function requestWithMeta<TData>(
  config: AxiosRequestConfig,
): Promise<{ data: TData; meta?: PaginationMeta }> {
  try {
    const response = await apiClient.request<ApiResponse<TData>>(config);
    const body = response.data;

    if (!body.success) {
      throw new ApiError({
        message: body.error.message,
        code: body.error.code,
        status: response.status,
        details: body.error.details,
      });
    }

    return { data: body.data, meta: body.meta };
  } catch (error) {
    throw toApiError(error);
  }
}

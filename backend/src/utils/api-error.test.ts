import { describe, expect, it } from "vitest";

import { ApiError, isApiError } from "@/utils/api-error";

describe("ApiError factories", () => {
  /**
   * The status/code pairing is part of the public API contract — the frontend
   * branches on `code`, not on the status — so each factory is pinned.
   */
  it.each([
    ["badRequest", ApiError.badRequest(), 400, "BAD_REQUEST"],
    ["validation", ApiError.validation(), 422, "VALIDATION_ERROR"],
    ["unauthorized", ApiError.unauthorized(), 401, "UNAUTHORIZED"],
    ["forbidden", ApiError.forbidden(), 403, "FORBIDDEN"],
    ["notFound", ApiError.notFound(), 404, "NOT_FOUND"],
    ["conflict", ApiError.conflict(), 409, "CONFLICT"],
    ["tooManyRequests", ApiError.tooManyRequests(), 429, "RATE_LIMITED"],
    ["internal", ApiError.internal(), 500, "INTERNAL_ERROR"],
    ["badGateway", ApiError.badGateway(), 502, "UPSTREAM_ERROR"],
    ["notConfigured", ApiError.notConfigured(), 503, "NOT_CONFIGURED"],
  ] as const)("%s maps to %i / %s", (_name, error, statusCode, code) => {
    expect(error.statusCode).toBe(statusCode);
    expect(error.code).toBe(code);
  });

  it("carries a default message and allows an override", () => {
    expect(ApiError.notFound().message).toBe("Resource not found.");
    expect(ApiError.notFound("No such project.").message).toBe("No such project.");
  });

  it("carries validation details when given them", () => {
    const details = [{ path: "email", message: "Enter a valid email address." }];
    const error = ApiError.validation("Validation failed.", details);

    expect(error.details).toEqual(details);
  });

  it("leaves details undefined when none were supplied", () => {
    expect(ApiError.notFound().details).toBeUndefined();
  });
});

describe("ApiError instances", () => {
  it("is a real Error, so stacks and instanceof both work", () => {
    const error = ApiError.notFound();

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.name).toBe("ApiError");
    expect(error.stack).toBeTruthy();
  });

  /**
   * The error handler uses this flag to decide whether a throw is a handled
   * condition or a bug worth logging with a stack trace.
   */
  it("marks itself operational", () => {
    expect(ApiError.notFound().isOperational).toBe(true);
  });

  it("omits the factory frame from the stack", () => {
    // `captureStackTrace(this, ApiError)` means the trace starts at the caller,
    // not inside the constructor — which is what makes these logs readable.
    expect(ApiError.notFound().stack).not.toMatch(/at new ApiError/);
  });
});

describe("isApiError", () => {
  it("accepts an ApiError", () => {
    expect(isApiError(ApiError.notFound())).toBe(true);
  });

  /** Anything else is treated as a bug and reported as a generic 500. */
  it("rejects anything else", () => {
    for (const value of [
      new Error("plain"),
      new TypeError("wrong type"),
      { statusCode: 404, code: "NOT_FOUND" },
      "NOT_FOUND",
      null,
      undefined,
      404,
    ]) {
      expect(isApiError(value), JSON.stringify(value)).toBe(false);
    }
  });
});

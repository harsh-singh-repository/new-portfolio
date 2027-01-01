import type { Response } from "express";

import { describe, expect, it, vi } from "vitest";

import { buildPaginationMeta, sendError, sendSuccess } from "@/utils/api-response";

/**
 * Minimal Express `Response` double.
 *
 * Only `status()` and `json()` are exercised, and `status()` has to be
 * chainable because the helpers call `res.status(...).json(...)`.
 */
function mockResponse() {
  const json = vi.fn<(body: unknown) => void>();
  const status = vi.fn<(code: number) => { json: typeof json }>().mockReturnValue({ json });

  return {
    res: { status } as unknown as Response,
    status,
    json,
    /** The envelope as actually sent, for assertions about absent keys. */
    body: () => json.mock.calls[0]?.[0] as Record<string, unknown> | undefined,
  };
}

describe("sendSuccess", () => {
  it("wraps data in the success envelope with a 200 by default", () => {
    const { res, status, json } = mockResponse();

    sendSuccess(res, { id: "abc" });

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: { id: "abc" } });
  });

  it("honours an explicit status, as created resources need", () => {
    const { res, status, json } = mockResponse();

    sendSuccess(res, { id: "abc" }, { status: 201 });

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data: { id: "abc" } });
  });

  /**
   * `meta` is omitted rather than sent as undefined: the frontend checks for
   * its presence to decide whether a response is paginated.
   */
  it("omits meta entirely when there is none", () => {
    const { res, json, body } = mockResponse();

    sendSuccess(res, []);

    expect(json).toHaveBeenCalledWith({ success: true, data: [] });
    expect(body()).not.toHaveProperty("meta");
  });

  it("includes meta when supplied", () => {
    const { res, json } = mockResponse();
    const meta = { page: 1, pageSize: 12, total: 30, totalPages: 3 };

    sendSuccess(res, [], { meta });

    expect(json).toHaveBeenCalledWith({ success: true, data: [], meta });
  });

  it("preserves null and empty data rather than dropping the key", () => {
    const { res, json } = mockResponse();

    sendSuccess(res, null);

    expect(json).toHaveBeenCalledWith({ success: true, data: null });
  });
});

describe("sendError", () => {
  it("emits the error envelope at the given status", () => {
    const { res, status, json } = mockResponse();

    sendError(res, { status: 404, code: "NOT_FOUND", message: "Resource not found." });

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      error: { code: "NOT_FOUND", message: "Resource not found." },
    });
  });

  it("includes details when supplied", () => {
    const { res, json } = mockResponse();
    const details = [{ path: "email", message: "Enter a valid email address." }];

    sendError(res, {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Validation failed.",
      details,
    });

    expect(json).toHaveBeenCalledWith({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Validation failed.", details },
    });
  });

  it("omits the details key entirely when there are none", () => {
    const { res, body } = mockResponse();

    sendError(res, { status: 500, code: "INTERNAL_ERROR", message: "Something went wrong." });

    expect(body()?.error).not.toHaveProperty("details");
  });

  /** `success: false` is what the client branches on, so it is never omitted. */
  it("always reports success: false", () => {
    const { res, body } = mockResponse();

    sendError(res, { status: 401, code: "UNAUTHORIZED", message: "Authentication required." });

    expect(body()?.success).toBe(false);
  });
});

describe("buildPaginationMeta", () => {
  it("rounds partial pages up", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 12, total: 25 })).toEqual({
      page: 1,
      pageSize: 12,
      total: 25,
      totalPages: 3,
    });
  });

  it("reports exact page counts without an extra page", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 12, total: 24 }).totalPages).toBe(2);
  });

  /** An empty collection is zero pages, not one. */
  it("reports zero pages for an empty result set", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 12, total: 0 }).totalPages).toBe(0);
  });

  it("guards against a division by zero", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 0, total: 10 }).totalPages).toBe(0);
  });
});

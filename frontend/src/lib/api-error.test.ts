import { describe, expect, it } from "vitest";

import { ApiError, isApiErrorBody } from "@/lib/api-error";

describe("ApiError", () => {
  it("is a real Error, so it survives a throw and a catch", () => {
    const error = new ApiError({ message: "Not found.", code: "NOT_FOUND", status: 404 });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.name).toBe("ApiError");
    expect(error.message).toBe("Not found.");
    expect(error.code).toBe("NOT_FOUND");
    expect(error.status).toBe(404);
  });

  it("carries validation details when the backend sent them", () => {
    const details = [{ path: "email", message: "Enter a valid email address." }];
    const error = new ApiError({
      message: "Validation failed.",
      code: "VALIDATION_ERROR",
      status: 422,
      details,
    });

    expect(error.details).toEqual(details);
  });

  /** Used to decide whether to redirect to the login page. */
  describe("isUnauthorized", () => {
    it("is true only for a 401", () => {
      const at = (status: number) => new ApiError({ message: "x", code: "C", status });

      expect(at(401).isUnauthorized).toBe(true);
      expect(at(403).isUnauthorized).toBe(false);
      expect(at(404).isUnauthorized).toBe(false);
      expect(at(500).isUnauthorized).toBe(false);
    });
  });

  /** Used to decide whether retrying is pointless. */
  describe("isClientError", () => {
    it("covers 4xx and nothing else", () => {
      const at = (status: number) => new ApiError({ message: "x", code: "C", status });

      expect(at(400).isClientError).toBe(true);
      expect(at(422).isClientError).toBe(true);
      expect(at(499).isClientError).toBe(true);
      expect(at(500).isClientError).toBe(false);
      expect(at(502).isClientError).toBe(false);
      expect(at(200).isClientError).toBe(false);
      // A network failure is status 0 — not a client error, and worth retrying.
      expect(at(0).isClientError).toBe(false);
    });
  });

  describe("network", () => {
    it("reports status 0, which distinguishes unreachable from any HTTP reply", () => {
      const error = ApiError.network();

      expect(error.status).toBe(0);
      expect(error.code).toBe("NETWORK_ERROR");
      expect(error.message).toBe("Could not reach the server.");
      expect(error.isClientError).toBe(false);
      expect(error.isUnauthorized).toBe(false);
    });

    it("accepts a custom message", () => {
      expect(ApiError.network("Offline.").message).toBe("Offline.");
    });
  });

  describe("unknown", () => {
    it("falls back to a generic 500", () => {
      const error = ApiError.unknown();

      expect(error.status).toBe(500);
      expect(error.code).toBe("UNKNOWN_ERROR");
      expect(error.message).toBe("Something went wrong.");
    });
  });
});

/**
 * Both transports — Axios and native fetch — unwrap the same envelope through
 * this guard, so UI error states never branch on transport details.
 */
describe("isApiErrorBody", () => {
  it("accepts a well-formed error envelope", () => {
    expect(isApiErrorBody({ success: false, error: { code: "NOT_FOUND", message: "Gone." } })).toBe(
      true,
    );
  });

  it("accepts one carrying details", () => {
    expect(
      isApiErrorBody({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Bad.",
          details: [{ path: "a", message: "b" }],
        },
      }),
    ).toBe(true);
  });

  /** A success envelope must never be mistaken for a failure. */
  it("rejects a success envelope", () => {
    expect(isApiErrorBody({ success: true, data: { id: "1" } })).toBe(false);
  });

  it("rejects envelopes missing the required error fields", () => {
    for (const bad of [
      { success: false },
      { success: false, error: null },
      { success: false, error: {} },
      { success: false, error: { code: "X" } },
      { success: false, error: { message: "X" } },
      { success: false, error: { code: 404, message: "X" } },
      { success: false, error: { code: "X", message: 404 } },
      { success: false, error: "NOT_FOUND" },
      { error: { code: "X", message: "Y" } },
    ]) {
      expect(isApiErrorBody(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  /** An HTML error page or an empty body must not crash the unwrapping. */
  it("rejects non-objects without throwing", () => {
    for (const bad of [null, undefined, "", "<html>502 Bad Gateway</html>", 0, 502, true, []]) {
      expect(isApiErrorBody(bad), JSON.stringify(bad)).toBe(false);
    }
  });
});

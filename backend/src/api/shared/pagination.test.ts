import { describe, expect, it } from "vitest";

import { MAX_PAGE_SIZE, paginationSchema, toPrismaRange } from "@/api/shared/pagination";

describe("paginationSchema", () => {
  it("defaults to the first page with a page size of 12", () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 12 });
  });

  /** Query strings arrive as strings, so coercion is part of the contract. */
  it("coerces numeric strings, as they arrive from a query string", () => {
    expect(paginationSchema.parse({ page: "3", pageSize: "25" })).toEqual({
      page: 3,
      pageSize: 25,
    });
  });

  /**
   * The cap is the point: without it `?pageSize=100000` pulls an entire table
   * in one request.
   */
  it("rejects a page size above the cap rather than silently clamping it", () => {
    expect(paginationSchema.safeParse({ pageSize: MAX_PAGE_SIZE }).success).toBe(true);
    expect(paginationSchema.safeParse({ pageSize: MAX_PAGE_SIZE + 1 }).success).toBe(false);
    expect(paginationSchema.safeParse({ pageSize: "100000" }).success).toBe(false);
  });

  it("rejects non-positive and fractional values", () => {
    for (const bad of [
      { page: 0 },
      { page: -1 },
      { page: 1.5 },
      { pageSize: 0 },
      { pageSize: -10 },
      { pageSize: 2.5 },
    ]) {
      expect(paginationSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("rejects values that are not numbers at all", () => {
    expect(paginationSchema.safeParse({ page: "abc" }).success).toBe(false);
    expect(paginationSchema.safeParse({ pageSize: "all" }).success).toBe(false);
  });
});

describe("toPrismaRange", () => {
  it("translates the first page to a zero offset", () => {
    expect(toPrismaRange({ page: 1, pageSize: 12 })).toEqual({ skip: 0, take: 12 });
  });

  it("offsets by whole pages", () => {
    expect(toPrismaRange({ page: 2, pageSize: 12 })).toEqual({ skip: 12, take: 12 });
    expect(toPrismaRange({ page: 5, pageSize: 10 })).toEqual({ skip: 40, take: 10 });
  });
});

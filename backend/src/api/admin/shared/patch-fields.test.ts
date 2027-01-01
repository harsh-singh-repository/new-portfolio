import { describe, expect, it } from "vitest";
import { z } from "zod";

import { patchDateTime, patchText, patchUrl } from "@/api/admin/shared/patch-fields";

/**
 * These helpers encode the three-way contract a PATCH actually needs:
 *
 *   key absent   -> undefined -> leave unchanged
 *   key is ""    -> null      -> clear it
 *   key is null  -> null      -> clear it
 *   key is value -> value     -> set it
 *
 * Getting this wrong does not error — it silently destroys data — so each arm
 * is asserted explicitly rather than inferred.
 */

describe("patchText", () => {
  const schema = z.object({ bio: patchText(100) });

  it("leaves an absent key as undefined, so the service can skip it", () => {
    const result = schema.parse({});

    expect(result.bio).toBeUndefined();
  });

  it("maps an empty string to null, which means clear it", () => {
    expect(schema.parse({ bio: "" }).bio).toBeNull();
  });

  it("passes an explicit null through as null", () => {
    expect(schema.parse({ bio: null }).bio).toBeNull();
  });

  it("passes a real value through unchanged", () => {
    expect(schema.parse({ bio: "Engineer in Bengaluru" }).bio).toBe("Engineer in Bengaluru");
  });

  it("enforces the maximum length", () => {
    expect(schema.safeParse({ bio: "a".repeat(100) }).success).toBe(true);
    expect(schema.safeParse({ bio: "a".repeat(101) }).success).toBe(false);
  });

  /**
   * The distinction that matters: "field not sent" and "clear this field" must
   * not collapse into the same value, or a one-field PATCH wipes the rest.
   */
  it("distinguishes absent from cleared", () => {
    expect(schema.parse({}).bio).toBeUndefined();
    expect(schema.parse({ bio: "" }).bio).toBeNull();
  });
});

describe("patchUrl", () => {
  const schema = z.object({ avatarUrl: patchUrl });

  it("follows the same absent / clear / set contract", () => {
    expect(schema.parse({}).avatarUrl).toBeUndefined();
    expect(schema.parse({ avatarUrl: "" }).avatarUrl).toBeNull();
    expect(schema.parse({ avatarUrl: null }).avatarUrl).toBeNull();
    expect(schema.parse({ avatarUrl: "https://example.com/a.png" }).avatarUrl).toBe(
      "https://example.com/a.png",
    );
  });

  it("accepts http and https", () => {
    expect(schema.safeParse({ avatarUrl: "https://example.com" }).success).toBe(true);
    expect(schema.safeParse({ avatarUrl: "http://example.com" }).success).toBe(true);
    expect(schema.safeParse({ avatarUrl: "HTTPS://EXAMPLE.COM" }).success).toBe(true);
  });

  /**
   * Every field built on this helper is rendered directly into an `href` or
   * `src`. A bare `z.url()` delegates to the URL parser, which accepts any
   * scheme — so without the protocol restriction a stored `javascript:` URL
   * would be executable markup on the public site.
   */
  it("rejects schemes that would be executable in an href", () => {
    for (const hostile of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "  javascript:alert(1)",
      "vbscript:msgbox(1)",
      "data:text/html,<script>alert(1)</script>",
      "data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pg==",
    ]) {
      expect(
        schema.safeParse({ avatarUrl: hostile }).success,
        `${JSON.stringify(hostile)} must be rejected`,
      ).toBe(false);
    }
  });

  it("rejects other non-web schemes", () => {
    for (const scheme of ["ftp://example.com", "file:///etc/passwd", "mailto:a@b.com"]) {
      expect(schema.safeParse({ avatarUrl: scheme }).success, scheme).toBe(false);
    }
  });

  it("rejects values that are not URLs at all", () => {
    for (const bad of ["not-a-url", "//example.com", "example.com", "/relative/path"]) {
      expect(schema.safeParse({ avatarUrl: bad }).success, bad).toBe(false);
    }
  });
});

describe("patchDateTime", () => {
  const schema = z.object({ publishedAt: patchDateTime });

  it("follows the same absent / clear / set contract", () => {
    expect(schema.parse({}).publishedAt).toBeUndefined();
    expect(schema.parse({ publishedAt: "" }).publishedAt).toBeNull();
    expect(schema.parse({ publishedAt: null }).publishedAt).toBeNull();
    expect(schema.parse({ publishedAt: "2027-01-01T00:00:00Z" }).publishedAt).toBe(
      "2027-01-01T00:00:00Z",
    );
  });

  it("accepts ISO timestamps with and without milliseconds", () => {
    expect(schema.safeParse({ publishedAt: "2027-01-01T00:00:00Z" }).success).toBe(true);
    expect(schema.safeParse({ publishedAt: "2027-01-01T00:00:00.000Z" }).success).toBe(true);
  });

  it("rejects a date without a time, which would otherwise publish at an arbitrary hour", () => {
    expect(schema.safeParse({ publishedAt: "2027-01-01" }).success).toBe(false);
  });

  it("rejects nonsense", () => {
    expect(schema.safeParse({ publishedAt: "soon" }).success).toBe(false);
    expect(schema.safeParse({ publishedAt: "01/01/2027" }).success).toBe(false);
  });
});

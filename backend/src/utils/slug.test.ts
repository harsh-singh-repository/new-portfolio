import { describe, expect, it, vi } from "vitest";

import { SLUG_PATTERN, slugify, uniqueSlug } from "@/utils/slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("collapses runs of punctuation into a single hyphen", () => {
    expect(slugify("Next.js 16 — what's new?!")).toBe("next-js-16-what-s-new");
  });

  it("trims leading and trailing separators", () => {
    expect(slugify("  --Hello--  ")).toBe("hello");
  });

  /**
   * The NFKD + combining-mark removal exists so an accented letter keeps its
   * base character. A naive `[^a-z0-9]` filter would delete the letter
   * entirely, turning "Café" into "caf".
   */
  it("folds accents to their base letters rather than dropping them", () => {
    expect(slugify("Café Déjà Vu")).toBe("cafe-deja-vu");
    expect(slugify("Über Çöl")).toBe("uber-col");
  });

  it("returns an empty string when nothing survives", () => {
    expect(slugify("日本語")).toBe("");
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });

  it("caps length at 80 characters", () => {
    const slug = slugify("a".repeat(200));
    expect(slug).toHaveLength(80);
  });

  /**
   * Truncating at 80 can land mid-separator. A trailing hyphen would both look
   * wrong in a URL and fail SLUG_PATTERN, so it is stripped after the slice.
   */
  it("does not leave a trailing hyphen after truncation", () => {
    // 79 characters, then a separator, then more — the cut lands on the hyphen.
    const input = `${"a".repeat(79)} tail`;
    const slug = slugify(input);

    expect(slug.endsWith("-")).toBe(false);
    expect(slug).toMatch(SLUG_PATTERN);
  });

  it("always produces a value matching SLUG_PATTERN when non-empty", () => {
    const inputs = [
      "Hello World",
      "Next.js 16 — what's new?!",
      "Café Déjà Vu",
      "multiple   spaces",
      "MiXeD CaSe 123",
      "trailing-",
      "-leading",
    ];

    for (const input of inputs) {
      const slug = slugify(input);
      if (slug) expect(slug, `slugify(${JSON.stringify(input)})`).toMatch(SLUG_PATTERN);
    }
  });
});

describe("SLUG_PATTERN", () => {
  it("accepts hyphen-separated alphanumerics", () => {
    expect("hello-world-2").toMatch(SLUG_PATTERN);
    expect("a").toMatch(SLUG_PATTERN);
  });

  it("rejects anything that could read as a path or a URL", () => {
    for (const bad of [
      "",
      "-leading",
      "trailing-",
      "double--hyphen",
      "Upper",
      "with space",
      "with_underscore",
      "../traversal",
      "/absolute",
      "http://example.com",
      "dots.in.slug",
    ]) {
      expect(bad, `${JSON.stringify(bad)} should not match`).not.toMatch(SLUG_PATTERN);
    }
  });
});

describe("uniqueSlug", () => {
  it("returns the base slug when it is free", async () => {
    const exists = vi.fn<(candidate: string) => Promise<boolean>>().mockResolvedValue(false);

    await expect(uniqueSlug("Hello World", exists)).resolves.toBe("hello-world");
    expect(exists).toHaveBeenCalledExactlyOnceWith("hello-world");
  });

  it("appends a numeric suffix starting at 2, skipping taken candidates", async () => {
    const taken = new Set(["post", "post-2", "post-3"]);
    const exists = (candidate: string) => Promise.resolve(taken.has(candidate));

    await expect(uniqueSlug("Post", exists)).resolves.toBe("post-4");
  });

  /**
   * A title made entirely of characters that cannot appear in a slug still has
   * to produce a usable URL rather than an empty one.
   */
  it('falls back to "item" when the input slugifies to nothing', async () => {
    const exists = () => Promise.resolve(false);

    await expect(uniqueSlug("日本語", exists)).resolves.toBe("item");
  });

  it("throws rather than looping forever when every candidate is taken", async () => {
    const exists = () => Promise.resolve(true);

    await expect(uniqueSlug("post", exists)).rejects.toThrow(
      /Could not derive a unique slug from "post"/,
    );
  });
});

import { describe, expect, it } from "vitest";

import { excerptFromMarkdown, renderMarkdown } from "@/lib/markdown";

const html = async (source: string) => (await renderMarkdown(source)).html;

describe("renderMarkdown: basic conversion", () => {
  it("converts prose to HTML", async () => {
    const output = await html("Hello **world**.");

    expect(output).toContain("<p>");
    expect(output).toContain("<strong>world</strong>");
  });

  it("supports GitHub-flavoured markdown", async () => {
    const table = ["| a | b |", "| - | - |", "| 1 | 2 |"].join("\n");
    const output = await html(table);

    expect(output).toContain("<table>");
    expect(output).toContain("<td>1</td>");
  });

  it("renders an empty document as empty output rather than throwing", async () => {
    await expect(renderMarkdown("")).resolves.toEqual({ html: "", toc: [] });
  });
});

/**
 * The security boundary of the blog.
 *
 * `remark-rehype` runs with `allowDangerousHtml: false`, so raw HTML in the
 * markdown is dropped outright rather than merely scrubbed — it never even
 * reaches the sanitizer. These assertions pin that behaviour, because the
 * failure mode is silent: a widened schema or a reordered pipeline would still
 * produce perfectly valid-looking articles.
 */
describe("renderMarkdown: raw HTML is dropped", () => {
  it("drops script tags", async () => {
    const output = await html("Before\n\n<script>alert(1)</script>\n\nAfter");

    expect(output).not.toContain("<script");
    expect(output).not.toContain("alert(1)");
    expect(output).toContain("Before");
    expect(output).toContain("After");
  });

  it("drops iframes, objects and embeds", async () => {
    const output = await html(
      [
        '<iframe src="https://evil.example"></iframe>',
        '<object data="https://evil.example"></object>',
        '<embed src="https://evil.example">',
      ].join("\n\n"),
    );

    expect(output).not.toContain("<iframe");
    expect(output).not.toContain("<object");
    expect(output).not.toContain("<embed");
    expect(output).not.toContain("evil.example");
  });

  it("drops inline event handlers", async () => {
    const output = await html(
      ['<img src="x" onerror="alert(1)">', '<div onclick="alert(2)">text</div>'].join("\n\n"),
    );

    expect(output).not.toMatch(/onerror/i);
    expect(output).not.toMatch(/onclick/i);
    expect(output).not.toContain("alert(");
  });

  it("drops svg, which is XML that can carry script", async () => {
    const output = await html('<svg onload="alert(1)"><script>alert(2)</script></svg>');

    expect(output).not.toContain("<svg");
    expect(output).not.toContain("<script");
    expect(output).not.toMatch(/onload/i);
    // What is left is inert text in a paragraph. The payload's *characters* can
    // survive; what must not survive is any element or attribute that would
    // execute them.
    expect(output).toBe("<p>alert(2)</p>");
  });

  it("drops style tags and elements", async () => {
    const output = await html('<style>body{display:none}</style>\n\n<p style="color:red">x</p>');

    expect(output).not.toContain("<style");
    expect(output).not.toContain("display:none");
  });

  it("neutralises javascript: URLs written as markdown links", async () => {
    const output = await html("[click me](javascript:alert(1))");

    // The link text survives; the executable href must not.
    expect(output).toContain("click me");
    expect(output).not.toMatch(/href="javascript:/i);
  });

  it("neutralises data: URLs written as markdown links and images", async () => {
    const output = await html(
      [
        "[link](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)",
        "![img](data:text/html,<script>alert(1)</script>)",
      ].join("\n\n"),
    );

    expect(output).not.toMatch(/href="data:text\/html/i);
    expect(output).not.toContain("<script");
  });

  it("does not let an HTML comment reopen a tag", async () => {
    const output = await html("<!-- --><script>alert(1)</script>");

    expect(output).not.toContain("<script");
    expect(output).not.toContain("alert(1)");
  });
});

/**
 * Sanitization runs *before* rehype-slug, hardenLinksAndImages and Shiki.
 * Running it last would force the schema to permit the inline styles and
 * classes Shiki emits — a far wider hole — so these tests confirm our own
 * transformations still land after the scrub.
 */
describe("renderMarkdown: our transformations survive sanitization", () => {
  it("adds ids to headings", async () => {
    const output = await html("## Getting started");

    expect(output).toMatch(/<h2[^>]*id="getting-started"/);
  });

  it("hardens external links with target and rel", async () => {
    const output = await html("[Example](https://example.com)");

    expect(output).toContain('href="https://example.com"');
    expect(output).toContain('target="_blank"');
    // `noopener` matters: without it the opened page can reach back through
    // `window.opener`.
    expect(output).toContain('rel="noreferrer noopener"');
  });

  it("leaves in-page anchors alone", async () => {
    const output = await html("[Section](#section)");

    expect(output).toContain('href="#section"');
    expect(output).not.toContain('target="_blank"');
  });

  it("lazy-loads images", async () => {
    const output = await html("![Alt text](https://example.com/a.png)");

    expect(output).toContain('loading="lazy"');
    expect(output).toContain('decoding="async"');
    expect(output).toContain('alt="Alt text"');
  });

  it("highlights fenced code with Shiki", async () => {
    const output = await html(["```ts", "const x: number = 1;", "```"].join("\n"));

    // Shiki emits a <pre> carrying the themes it was configured with, plus
    // per-token spans — none of which the sanitizer is widened to allow,
    // precisely because it has already run by this point.
    expect(output).toContain("<pre");
    expect(output).toMatch(/shiki|style=/);
    expect(output).toContain("span");
  });

  /** An unknown language must not take the whole article down. */
  it("falls back to plain text for an unknown language", async () => {
    const output = await html(["```not-a-real-language", "some content", "```"].join("\n"));

    expect(output).toContain("<pre");
    expect(output).toContain("some content");
  });

  it("renders a fence with no language", async () => {
    const output = await html(["```", "plain", "```"].join("\n"));

    expect(output).toContain("<pre");
    expect(output).toContain("plain");
  });

  /**
   * Code content is escaped, not executed — otherwise an article *about* XSS
   * could not safely show an example of it.
   */
  it("escapes markup inside code blocks", async () => {
    const output = await html(["```html", "<script>alert(1)</script>", "```"].join("\n"));

    // Shiki tokenizes into per-colour spans, so the escaped text is not
    // contiguous — assert on the escaping itself rather than on a whole tag.
    expect(output).not.toContain("<script");
    expect(output).toContain("&#x3C;");
    expect(output).toContain("script");
  });
});

describe("renderMarkdown: table of contents", () => {
  it("lists h2 and h3 headings in document order", async () => {
    const { toc } = await renderMarkdown(
      ["# Title", "## First", "### Nested", "## Second"].join("\n\n"),
    );

    expect(toc).toEqual([
      { id: "first", text: "First", depth: 2 },
      { id: "nested", text: "Nested", depth: 3 },
      { id: "second", text: "Second", depth: 2 },
    ]);
  });

  /**
   * h2, h3 and h4 are section, subsection and topic — as deep as the prose
   * styles visually distinguish, and the three levels `TocEntry["depth"]` and
   * the rail's indent map are both built around. h1 is the article title, which
   * is rendered outside the body and would be a contents entry pointing at the
   * page you are already on. h5 and below are dropped: past three levels the
   * panel stops reading as a map.
   */
  it("lists h2 through h4 and excludes h1, h5 and deeper", async () => {
    const { toc } = await renderMarkdown(
      ["# One", "## Two", "### Three", "#### Four", "##### Five", "###### Six"].join("\n\n"),
    );

    expect(toc).toEqual([
      { id: "two", text: "Two", depth: 2 },
      { id: "three", text: "Three", depth: 3 },
      { id: "four", text: "Four", depth: 4 },
    ]);
  });

  /**
   * The reason the TOC is built from the AST rather than by scanning the
   * source: a `#` inside a fenced code block is not a heading, and a regex
   * cannot tell the difference.
   */
  it("ignores headings inside fenced code blocks", async () => {
    const source = [
      "## Real heading",
      "```sh",
      "# This is a shell comment, not a heading",
      "```",
      "```md",
      "## Neither is this",
      "```",
    ].join("\n\n");

    const { toc } = await renderMarkdown(source);

    expect(toc.map((entry) => entry.text)).toEqual(["Real heading"]);
  });

  it("strips inline formatting from heading text", async () => {
    const { toc } = await renderMarkdown("## A `code` and **bold** heading");

    expect(toc[0]?.text).toBe("A code and bold heading");
  });

  /** Duplicate headings must still produce unique, linkable anchors. */
  it("suffixes duplicate headings, matching the anchors rehype-slug generates", async () => {
    const { html: output, toc } = await renderMarkdown(
      ["## Setup", "## Setup", "## Setup"].join("\n\n"),
    );

    expect(toc.map((entry) => entry.id)).toEqual(["setup", "setup-1", "setup-2"]);

    // The contract that matters: every TOC id exists as an anchor in the HTML.
    for (const entry of toc) {
      expect(output).toContain(`id="${entry.id}"`);
    }
  });

  it("skips headings with no text", async () => {
    const { toc } = await renderMarkdown("## \n\n## Real");

    expect(toc.map((entry) => entry.text)).toEqual(["Real"]);
  });

  it("is empty for a document with no headings", async () => {
    const { toc } = await renderMarkdown("Just prose.");

    expect(toc).toEqual([]);
  });
});

describe("excerptFromMarkdown", () => {
  it("strips markdown syntax down to plain text", async () => {
    expect(excerptFromMarkdown("## Heading\n\nSome **bold** and _italic_ text.")).toBe(
      "Heading Some bold and italic text.",
    );
  });

  it("removes code blocks and inline code", () => {
    expect(excerptFromMarkdown("Intro\n\n```ts\nconst x = 1;\n```\n\nOutro")).toBe("Intro Outro");
    expect(excerptFromMarkdown("Run `npm install` first.")).toBe("Run first.");
  });

  it("keeps link text but discards the target", () => {
    expect(excerptFromMarkdown("See [the docs](https://example.com/a/b).")).toBe("See the docs.");
  });

  it("drops images entirely", () => {
    expect(excerptFromMarkdown("![alt](https://example.com/a.png) After")).toBe("After");
  });

  it("returns short text unchanged", () => {
    expect(excerptFromMarkdown("Short.")).toBe("Short.");
  });

  /** Truncation happens on a word boundary so the excerpt does not end mid-word. */
  it("truncates on a word boundary with an ellipsis", () => {
    const source = Array.from({ length: 60 }, () => "word").join(" ");
    const excerpt = excerptFromMarkdown(source, 40);

    expect(excerpt.endsWith("...")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(43);
    expect(excerpt).not.toMatch(/wor\.\.\.$/);
  });

  it("honours a custom maximum length", () => {
    const excerpt = excerptFromMarkdown("a".repeat(500), 20);

    expect(excerpt.length).toBeLessThanOrEqual(23);
  });

  it("collapses whitespace", () => {
    expect(excerptFromMarkdown("Line one\n\n\nLine   two")).toBe("Line one Line two");
  });
});

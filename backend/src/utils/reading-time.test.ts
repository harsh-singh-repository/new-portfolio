import { describe, expect, it } from "vitest";

import { estimateReadingMinutes } from "@/utils/reading-time";

/** 200 words per minute is the constant the estimator is built around. */
const WORDS_PER_MINUTE = 200;
const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

describe("estimateReadingMinutes", () => {
  it("rounds to the nearest minute at 200 words per minute", () => {
    expect(estimateReadingMinutes(words(WORDS_PER_MINUTE))).toBe(1);
    expect(estimateReadingMinutes(words(WORDS_PER_MINUTE * 6))).toBe(6);
  });

  /** "0 min read" reads as a bug, not as a value. */
  it("never reports less than a minute", () => {
    expect(estimateReadingMinutes("")).toBe(1);
    expect(estimateReadingMinutes("one two three")).toBe(1);
  });

  /**
   * The headline behaviour: a post that is mostly a long configuration file is
   * not a twenty-minute read. Counting code as prose inflates the estimate
   * badly for exactly the technical articles this blog is for.
   */
  it("excludes fenced code blocks from the word count", () => {
    const prose = words(200);
    const code = ["```ts", words(2000), "```"].join("\n");

    expect(estimateReadingMinutes(`${prose}\n\n${code}`)).toBe(1);
  });

  it("excludes tilde-fenced blocks too", () => {
    const prose = words(200);
    const code = ["~~~", words(2000), "~~~"].join("\n");

    expect(estimateReadingMinutes(`${prose}\n\n${code}`)).toBe(1);
  });

  it("excludes inline code", () => {
    const prose = words(200);
    const inline = `\`${words(2000)}\``;

    expect(estimateReadingMinutes(`${prose} ${inline}`)).toBe(1);
  });

  /** A URL is not read aloud, so it should not cost reading time. */
  it("counts link text but not link targets", () => {
    const longUrl = `https://example.com/${"segment/".repeat(200)}`;

    expect(estimateReadingMinutes(`${words(200)} [link](${longUrl})`)).toBe(1);
  });

  it("ignores image alt text and targets entirely", () => {
    const image = `![${words(500)}](https://example.com/${words(500)}.png)`;

    expect(estimateReadingMinutes(`${words(200)} ${image}`)).toBe(1);
  });

  it("does not count markdown punctuation as words", () => {
    const decorated = words(200)
      .split(" ")
      .map((word) => `**${word}**`)
      .join(" ");

    expect(estimateReadingMinutes(`## Heading\n\n> ${decorated}`)).toBe(1);
  });

  it("scales with genuine prose length", () => {
    expect(estimateReadingMinutes(words(2000))).toBe(10);
  });
});

/**
 * Estimated reading time for markdown, in minutes.
 *
 * Computed on write so listings never have to load article bodies just to
 * show "6 min".
 *
 * Fenced code blocks are excluded from the word count. Code is read far more
 * slowly than prose, but counting it as prose inflates the estimate badly for
 * exactly the technical articles this blog is for — a post that is mostly a
 * long configuration file is not a twenty-minute read.
 */

const WORDS_PER_MINUTE = 200;

export function estimateReadingMinutes(markdown: string): number {
  const withoutCode = markdown
    // Fenced blocks, including the fence lines.
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/~~~[\s\S]*?~~~/g, " ")
    // Inline code.
    .replace(/`[^`\n]*`/g, " ")
    // Image and link targets: the URL is not read.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    // Remaining markdown punctuation.
    .replace(/[#>*_~|-]/g, " ");

  const words = withoutCode.split(/\s+/).filter((word) => word.length > 0).length;

  // Always at least a minute: "0 min read" reads as an error, not a value.
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/**
 * Slug helpers.
 *
 * Slugs are part of public URLs, so they are generated deterministically and
 * validated on input rather than trusting whatever the dashboard sends.
 */

/** Characters allowed in a slug: lowercase alphanumerics separated by hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Unicode combining marks (U+0300–U+036F), which NFKD decomposition leaves
 * behind.
 *
 * Built from a string of escapes rather than a regex literal so the pattern
 * itself contains no invisible characters: literal combining marks render as
 * nothing in most editors and are easily corrupted by a tool that guesses the
 * wrong encoding.
 */
const COMBINING_MARKS_PATTERN = "[\\u0300-\\u036f]";

export function slugify(input: string): string {
  // Constructed per call: a module-level /g regex carries `lastIndex` state,
  // which is a classic source of intermittent bugs.
  const combiningMarks = new RegExp(COMBINING_MARKS_PATTERN, "g");

  return (
    input
      .normalize("NFKD")
      // Decomposition splits an accented letter into base + combining mark, so
      // dropping the marks keeps the word rather than deleting the letter.
      .replace(combiningMarks, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      // Truncation can leave a trailing hyphen behind.
      .replace(/-+$/g, "")
  );
}

/**
 * Append a numeric suffix until the slug is unique.
 *
 * `exists` is supplied by the caller so this stays independent of which table
 * is being written to.
 */
export async function uniqueSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const root = slugify(base) || "item";

  if (!(await exists(root))) return root;

  for (let suffix = 2; suffix < 1000; suffix++) {
    const candidate = `${root}-${suffix}`;
    if (!(await exists(candidate))) return candidate;
  }

  throw new Error(`Could not derive a unique slug from "${base}".`);
}

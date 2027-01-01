import { readFile } from "node:fs/promises";
import path from "node:path";

import { resolveRegistryEntry } from "@/registry";

/**
 * Read a registry component's real source.
 *
 * The source shown and copied on a documentation page is the actual file,
 * not a stored duplicate. A copy in the database would drift from the
 * implementation the preview renders, and nobody would notice until someone
 * pasted code that no longer matched the demo above it.
 *
 * The path comes from the registry map, never from the request: an unknown
 * `ref` returns null long before anything touches the filesystem. The
 * containment check below is belt-and-braces for the same property.
 */

/**
 * Project-relative prefix every registry source shares.
 *
 * Repeated as a literal in the `path.join` calls below rather than
 * interpolated from here: the bundler only recognises the subfolder when the
 * segment is a literal argument, and a variable — even a `const` — puts it
 * back to tracing the whole project.
 */
const REGISTRY_DIR = "src/registry";

export async function readRegistrySource(ref: string): Promise<string | null> {
  const entry = resolveRegistryEntry(ref);
  if (!entry) return null;

  const root = path.join(process.cwd(), "src/registry");

  /*
   * Built as `cwd + static subfolder + dynamic tail`, deliberately.
   *
   * Resolving `cwd` against a fully dynamic path makes the bundler trace the
   * entire project into the server bundle — every source file and all of
   * `public/` — because it cannot prove which directory is reachable. Keeping
   * the varying segment last narrows that to `src/registry`.
   */
  const relative = path.relative(REGISTRY_DIR, entry.sourcePath);
  const absolute = path.join(process.cwd(), "src/registry", relative);

  // Even though `sourcePath` is ours, verify the resolved path stays inside
  // the registry directory. A future edit that made these paths configurable
  // would otherwise become a file-disclosure bug silently.
  if (!absolute.startsWith(root + path.sep)) {
    return null;
  }

  try {
    return await readFile(absolute, "utf8");
  } catch {
    // Missing in a deployment that pruned sources: show the preview and
    // documentation without the code rather than failing the page.
    return null;
  }
}

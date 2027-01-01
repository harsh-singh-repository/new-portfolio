import { access } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { isRegistryRef, listRegistryRefs, resolveRegistryEntry } from "@/registry";
import { readRegistrySource } from "@/registry/source";

/**
 * The registry map is the security boundary of the component library.
 *
 * A `registryRef` from the database is only ever a key looked up in a literal
 * map of statically imported components — never a module path, never anything
 * evaluated. These tests pin that property, because the dangerous version of
 * this file (a dynamic `import(ref)`) would pass every functional test while
 * turning a database row into executable code.
 */

describe("resolveRegistryEntry", () => {
  it("resolves every ref the registry advertises", () => {
    for (const ref of listRegistryRefs()) {
      const entry = resolveRegistryEntry(ref);

      expect(entry, ref).not.toBeNull();
      expect(entry?.ref).toBe(ref);
      expect(typeof entry?.Component, `${ref} Component`).toBe("function");
    }
  });

  it("returns null for a ref that names nothing we ship", () => {
    expect(resolveRegistryEntry("buttons/does-not-exist")).toBeNull();
    expect(resolveRegistryEntry("")).toBeNull();
  });

  /**
   * A miss is the worst a hostile row can achieve: the page renders an
   * "implementation not found" notice. None of these must ever resolve, and
   * none of them must reach the filesystem or a module loader.
   */
  it("returns null for traversal and URL-shaped refs rather than resolving them", () => {
    for (const hostile of [
      "../../etc/passwd",
      "../package.json",
      "/etc/passwd",
      "C:\\Windows\\System32\\config\\SAM",
      "http://evil.example/payload.js",
      "https://evil.example/payload.js",
      "file:///etc/passwd",
      "data:text/javascript,alert(1)",
      "buttons/../../../secrets",
      "./buttons/button",
      "buttons/button.tsx",
      "buttons\\button",
      "node:fs",
      "@/registry/buttons/button",
    ]) {
      expect(resolveRegistryEntry(hostile), hostile).toBeNull();
      expect(isRegistryRef(hostile), hostile).toBe(false);
    }
  });

  /** Map lookups must not be satisfied by anything inherited from Object. */
  it("is not confused by prototype keys", () => {
    for (const key of ["__proto__", "constructor", "toString", "hasOwnProperty", "valueOf"]) {
      expect(resolveRegistryEntry(key), key).toBeNull();
    }
  });

  it("matches refs exactly, without trimming or case folding", () => {
    expect(resolveRegistryEntry("buttons/button")).not.toBeNull();
    expect(resolveRegistryEntry("Buttons/Button")).toBeNull();
    expect(resolveRegistryEntry(" buttons/button")).toBeNull();
    expect(resolveRegistryEntry("buttons/button ")).toBeNull();
  });
});

describe("the registry map itself", () => {
  const refs = listRegistryRefs();

  it("ships the nine documented components", () => {
    expect(refs).toHaveLength(9);
  });

  it("has no duplicate refs, so two entries cannot claim one implementation", () => {
    expect(new Set(refs).size).toBe(refs.length);
  });

  /**
   * The backend constrains `registryRef` to `category/name` segments so a
   * stored value cannot even look like a path or a URL. Every ref we ship has
   * to satisfy that same shape, or the dashboard could not save it.
   */
  it("uses only category/name refs", () => {
    for (const ref of refs) {
      expect(ref, ref).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("points every entry at a distinct source file under src/registry", () => {
    const paths = refs.map((ref) => resolveRegistryEntry(ref)?.sourcePath);

    expect(new Set(paths).size).toBe(refs.length);
    for (const sourcePath of paths) {
      expect(sourcePath, String(sourcePath)).toMatch(/^src\/registry\/[\w/-]+\.tsx$/);
    }
  });

  /**
   * Catches the quiet failure where a component is moved or renamed and the
   * map still points at the old path: previews keep working, but the
   * documentation page shows no source.
   */
  it("points at source files that actually exist on disk", async () => {
    for (const ref of refs) {
      const entry = resolveRegistryEntry(ref);
      const absolute = path.join(process.cwd(), entry!.sourcePath);

      await expect(access(absolute), `${ref} -> ${entry!.sourcePath}`).resolves.toBeUndefined();
    }
  });

  it("declares dependencies as an array of package names", () => {
    for (const ref of refs) {
      const entry = resolveRegistryEntry(ref);

      expect(Array.isArray(entry?.dependencies), ref).toBe(true);
      for (const dependency of entry!.dependencies) {
        expect(dependency, `${ref}: ${dependency}`).toMatch(/^(@[\w.-]+\/)?[\w.-]+$/);
      }
    }
  });
});

describe("readRegistrySource", () => {
  it("returns the real file contents for a known ref", async () => {
    const source = await readRegistrySource("buttons/button");

    expect(source).toBeTruthy();
    // The actual implementation, not a stored copy that could drift from it.
    expect(source).toContain("export");
    expect(source).toContain("Button");
  });

  it("returns null for an unknown ref, before touching the filesystem", async () => {
    await expect(readRegistrySource("buttons/nope")).resolves.toBeNull();
  });

  /**
   * The path comes from the registry map, never from the argument — so a
   * traversal attempt is rejected as an unknown ref rather than being
   * normalized into a real path.
   */
  it("returns null for traversal attempts rather than reading a file", async () => {
    for (const hostile of [
      "../../package.json",
      "../../../etc/passwd",
      "/etc/passwd",
      "buttons/../../../next.config.ts",
    ]) {
      await expect(readRegistrySource(hostile), hostile).resolves.toBeNull();
    }
  });

  it("reads each shipped component's source", async () => {
    for (const ref of listRegistryRefs()) {
      await expect(readRegistrySource(ref), ref).resolves.toBeTruthy();
    }
  });
});

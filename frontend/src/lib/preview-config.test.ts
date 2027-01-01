import { describe, expect, it } from "vitest";

import {
  EMPTY_PREVIEW_CONFIG,
  initialPreviewProps,
  parsePreviewConfig,
  previewConfigSchema,
} from "@/lib/preview-config";

/**
 * `previewConfig` is data that *describes* props — never code. The vocabulary
 * is deliberately tiny (select, boolean, text) and prop values are primitives
 * only, so there is no field that could carry an expression, a handler or
 * markup.
 *
 * It is validated on read as well as on write, so a malformed or hostile row
 * degrades to "no controls" instead of throwing inside a render.
 */

describe("parsePreviewConfig: valid input", () => {
  it("accepts a config with all three control types", () => {
    const config = parsePreviewConfig({
      controls: [
        { name: "variant", type: "select", options: ["primary", "ghost"], default: "primary" },
        { name: "disabled", type: "boolean", default: false },
        { name: "children", type: "text", default: "Click me", placeholder: "Label" },
      ],
      props: { size: "md", count: 3, loading: false },
    });

    expect(config.controls).toHaveLength(3);
    expect(config.props).toEqual({ size: "md", count: 3, loading: false });
  });

  it("defaults both keys so callers never handle undefined", () => {
    expect(parsePreviewConfig({})).toEqual({ controls: [], props: {} });
  });

  it("treats absent values as no controls", () => {
    expect(parsePreviewConfig(null)).toEqual(EMPTY_PREVIEW_CONFIG);
    expect(parsePreviewConfig(undefined)).toEqual(EMPTY_PREVIEW_CONFIG);
  });
});

/**
 * The failure mode this guards against is a blank page: a row that throws
 * during render takes the whole documentation page with it.
 */
describe("parsePreviewConfig: degrades instead of throwing", () => {
  it("falls back to no controls for structurally wrong input", () => {
    for (const bad of [
      "a string",
      42,
      true,
      [],
      { controls: "not-an-array" },
      { controls: [{ name: "x", type: "unknown-type" }] },
      { controls: [{ type: "boolean" }], props: {} },
      { controls: [{ name: "", type: "boolean" }] },
      { props: { nested: { not: "primitive" } } },
      { props: { arrayValue: [1, 2, 3] } },
      { props: { nullValue: null } },
    ]) {
      expect(parsePreviewConfig(bad), JSON.stringify(bad)).toEqual(EMPTY_PREVIEW_CONFIG);
    }
  });

  it("rejects a select with no options, which would render an empty control", () => {
    expect(parsePreviewConfig({ controls: [{ name: "v", type: "select", options: [] }] })).toEqual(
      EMPTY_PREVIEW_CONFIG,
    );
  });

  /** Bounds exist so a hostile row cannot render thousands of inputs. */
  it("enforces the declared bounds", () => {
    const tooManyControls = {
      controls: Array.from({ length: 11 }, (_, index) => ({
        name: `c${index}`,
        type: "boolean" as const,
      })),
    };
    const tooManyOptions = {
      controls: [
        {
          name: "v",
          type: "select",
          options: Array.from({ length: 13 }, (_, index) => `o${index}`),
        },
      ],
    };

    expect(parsePreviewConfig(tooManyControls)).toEqual(EMPTY_PREVIEW_CONFIG);
    expect(parsePreviewConfig(tooManyOptions)).toEqual(EMPTY_PREVIEW_CONFIG);
    expect(parsePreviewConfig({ controls: [{ name: "a".repeat(41), type: "boolean" }] })).toEqual(
      EMPTY_PREVIEW_CONFIG,
    );
  });

  /**
   * A `ReactNode` cannot be expressed in this vocabulary at all, which is the
   * point — markup arriving as a prop value stays an inert string.
   */
  it("keeps markup in a text value as a plain string, never as an element", () => {
    const config = parsePreviewConfig({
      controls: [{ name: "children", type: "text", default: "<img src=x onerror=alert(1)>" }],
    });

    const value = config.controls[0];
    expect(value?.type).toBe("text");
    expect(typeof (value?.type === "text" ? value.default : undefined)).toBe("string");
  });

  it("keeps prop values primitive", () => {
    const config = parsePreviewConfig({ props: { label: "<b>x</b>", n: 1, ok: true } });

    for (const value of Object.values(config.props)) {
      expect(["string", "number", "boolean"]).toContain(typeof value);
    }
  });
});

describe("previewConfigSchema", () => {
  it("reports failure rather than throwing, which is what the read path relies on", () => {
    expect(previewConfigSchema.safeParse({ controls: [{ type: "nope" }] }).success).toBe(false);
    expect(previewConfigSchema.safeParse({}).success).toBe(true);
  });
});

describe("initialPreviewProps", () => {
  it("starts from the fixed props", () => {
    const config = parsePreviewConfig({ props: { size: "md" } });

    expect(initialPreviewProps(config)).toEqual({ size: "md" });
  });

  it("uses each control's declared default", () => {
    const config = parsePreviewConfig({
      controls: [
        { name: "variant", type: "select", options: ["primary", "ghost"], default: "ghost" },
        { name: "disabled", type: "boolean", default: true },
        { name: "children", type: "text", default: "Click me" },
      ],
    });

    expect(initialPreviewProps(config)).toEqual({
      variant: "ghost",
      disabled: true,
      children: "Click me",
    });
  });

  it("falls back sensibly when a control declares no default", () => {
    const config = parsePreviewConfig({
      controls: [
        { name: "variant", type: "select", options: ["primary", "ghost"] },
        { name: "disabled", type: "boolean" },
        { name: "children", type: "text" },
      ],
    });

    expect(initialPreviewProps(config)).toEqual({
      // First option, so a select is never rendered with nothing chosen.
      variant: "primary",
      disabled: false,
      children: "",
    });
  });

  /**
   * Controls are merged *beneath* nothing and *over* the fixed props, so an
   * interactive control wins over a static value for the same prop name.
   */
  it("lets a control override a fixed prop of the same name", () => {
    const config = parsePreviewConfig({
      controls: [{ name: "size", type: "select", options: ["sm", "lg"], default: "lg" }],
      props: { size: "md" },
    });

    expect(initialPreviewProps(config).size).toBe("lg");
  });

  it("returns an empty object for an empty config", () => {
    expect(initialPreviewProps(EMPTY_PREVIEW_CONFIG)).toEqual({});
  });
});

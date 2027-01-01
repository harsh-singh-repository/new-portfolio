import { z } from "zod";

/**
 * Preview controls.
 *
 * The dashboard stores this as JSON on the component row. It is **data that
 * describes props**, never code — a control can name a prop and offer values
 * for it, and that is the entire vocabulary. There is no expression to
 * evaluate and no handler to attach.
 *
 * It is validated on read rather than trusted, so a malformed or hostile row
 * degrades to "no controls" instead of throwing inside a render.
 */

const controlBase = { name: z.string().min(1).max(40), label: z.string().max(60).optional() };

const previewControlSchema = z.discriminatedUnion("type", [
  z.object({
    ...controlBase,
    type: z.literal("select"),
    options: z.array(z.string().max(60)).min(1).max(12),
    default: z.string().max(60).optional(),
  }),
  z.object({
    ...controlBase,
    type: z.literal("boolean"),
    default: z.boolean().optional(),
  }),
  z.object({
    ...controlBase,
    type: z.literal("text"),
    default: z.string().max(200).optional(),
    placeholder: z.string().max(60).optional(),
  }),
]);

export type PreviewControl = z.infer<typeof previewControlSchema>;

export const previewConfigSchema = z.object({
  controls: z.array(previewControlSchema).max(10).default([]),
  /**
   * Fixed props merged beneath the controls.
   *
   * Primitives only. Allowing nested objects would be the first step toward
   * something that looks like code, and nothing here needs it.
   */
  props: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});

export type PreviewConfig = z.infer<typeof previewConfigSchema>;

export const EMPTY_PREVIEW_CONFIG: PreviewConfig = { controls: [], props: {} };

/** Parse a stored config, falling back to "no controls" when it is unusable. */
export function parsePreviewConfig(value: unknown): PreviewConfig {
  if (value === null || value === undefined) return EMPTY_PREVIEW_CONFIG;

  const result = previewConfigSchema.safeParse(value);
  return result.success ? result.data : EMPTY_PREVIEW_CONFIG;
}

/** Starting prop values, from each control's declared default. */
export function initialPreviewProps(config: PreviewConfig): Record<string, unknown> {
  const values: Record<string, unknown> = { ...config.props };

  for (const control of config.controls) {
    if (control.type === "boolean") values[control.name] = control.default ?? false;
    else if (control.type === "select")
      values[control.name] = control.default ?? control.options[0];
    else values[control.name] = control.default ?? "";
  }

  return values;
}

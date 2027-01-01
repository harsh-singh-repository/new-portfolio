import { z } from "zod";

/**
 * Field helpers for PATCH-style admin schemas.
 *
 * Two mistakes are easy to make here, and both silently destroy data:
 *
 * 1. `.default()` survives `.partial()`. A schema built as
 *    `createSchema.partial()` still fills in defaults for absent keys, so a
 *    PATCH of one field arrives at the service with `content: ""`,
 *    `tags: []`, `status: "DRAFT"` — indistinguishable from the caller
 *    explicitly clearing them. Update schemas must therefore be declared
 *    without defaults rather than derived from the create schema.
 *
 * 2. A transform that maps `undefined` to `null` turns "field not sent" into
 *    "clear this field". That is why the helpers below map only the empty
 *    string, leaving `undefined` intact so the service can skip it.
 *
 * The resulting three-way contract is what a PATCH actually needs:
 *
 *   key absent   -> undefined -> leave unchanged
 *   key is ""    -> null      -> clear it
 *   key is null  -> null      -> clear it
 *   key is value -> value     -> set it
 */

/**
 * Optional URL. Empty string clears; absent leaves unchanged.
 *
 * **Restricted to http and https.** Bare `z.url()` delegates to the URL parser,
 * which happily accepts `javascript:`, `data:` and `vbscript:` — and every
 * field built on this helper (avatar, resume, booking, social links, project
 * repository and demo links, cover images) is rendered straight into an `href`
 * or `src`. A stored `javascript:alert(1)` would therefore be executable
 * markup, which is exactly the "a database row cannot introduce code" property
 * the rest of this codebase is careful to preserve.
 *
 * Only the dashboard can write these fields, so this is defence in depth
 * rather than a hole open to the internet — but an admin session compromised
 * for one request should not be able to leave persistent script behind.
 */
export const patchUrl = z
  .union([
    z.url({
      protocol: /^https?$/,
      error: "Enter a valid http or https URL, including the scheme.",
    }),
    z.literal(""),
  ])
  .nullish()
  .transform((value) => (value === "" ? null : value));

/** Optional free text. Empty string clears; absent leaves unchanged. */
export function patchText(max: number) {
  return z
    .union([z.string().max(max), z.literal("")])
    .nullish()
    .transform((value) => (value === "" ? null : value));
}

/** Optional ISO timestamp. Empty string clears; absent leaves unchanged. */
export const patchDateTime = z
  .union([z.iso.datetime(), z.literal("")])
  .nullish()
  .transform((value) => (value === "" ? null : value));

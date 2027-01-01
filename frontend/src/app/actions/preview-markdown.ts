"use server";

import { getServerAdmin } from "@/lib/auth-server";
import { renderMarkdown } from "@/lib/markdown";

/**
 * Render markdown for the editor's preview pane.
 *
 * Done on the server so the preview uses *exactly* the same pipeline — and
 * the same sanitizer — as the published article. A separate client-side
 * renderer would eventually disagree with the real one, which is the worst
 * property a preview can have. It also keeps Shiki and the whole unified
 * toolchain out of the browser bundle.
 *
 * Authenticated: Server Actions are reachable by anyone who can load the app,
 * and this one does non-trivial parsing work on arbitrary input.
 */
export async function previewMarkdown(source: string): Promise<{ html: string; error?: string }> {
  const admin = await getServerAdmin();
  if (!admin) {
    return { html: "", error: "Not signed in." };
  }

  if (source.length > 200_000) {
    return { html: "", error: "That article is too long to preview." };
  }

  try {
    const { html } = await renderMarkdown(source);
    return { html };
  } catch (error) {
    // Malformed markdown should show a message in the preview pane, not take
    // down the editor the author is working in.
    return {
      html: "",
      error: error instanceof Error ? error.message : "Could not render that markdown.",
    };
  }
}

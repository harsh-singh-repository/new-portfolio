import { bundledLanguages, codeToHtml, type BundledLanguage } from "shiki";

import { CopyButton } from "@/components/ui/copy-button";

/**
 * Highlighted code with a copy button.
 *
 * A Server Component: Shiki runs during the render that produces the HTML, so
 * none of the highlighter — or its grammars, which are the bulk of it —
 * reaches the browser. The copy button is the only client code here.
 */
export async function CodeBlock({
  code,
  lang = "tsx",
  label,
  maxHeight,
}: {
  code: string;
  lang?: string;
  label?: string;
  /** CSS length. Long sources scroll instead of pushing the page down. */
  maxHeight?: string;
}) {
  // `codeToHtml` throws on an unknown language rather than degrading, and
  // there is no fallback option on this API — so check before calling.
  const resolvedLang: BundledLanguage | "text" =
    lang in bundledLanguages ? (lang as BundledLanguage) : "text";

  const html = await codeToHtml(code, {
    lang: resolvedLang,
    themes: { light: "github-light", dark: "github-dark" },
  });

  return (
    <div className="overflow-hidden rounded-lg border border-line-subtle">
      <div className="flex items-center justify-between gap-2 border-b border-line-subtle bg-surface-inset px-3 py-1.5">
        <span className="label-mono text-content-faint">{label ?? lang}</span>
        <CopyButton value={code} label="Copy code" />
      </div>
      <div
        className="code-surface overflow-auto"
        style={maxHeight ? { maxHeight } : undefined}
        // Produced by Shiki from text we read off disk, not from user input.
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

/** Single-line command with a copy button. */
export function CommandBlock({ command, label }: { command: string; label?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line-subtle bg-surface-inset px-3 py-2">
      <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs whitespace-nowrap text-content-secondary">
        {command}
      </code>
      <CopyButton value={command} label={label ?? "Copy command"} />
    </div>
  );
}

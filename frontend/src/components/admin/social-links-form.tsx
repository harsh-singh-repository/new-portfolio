"use client";

import { Check, Loader2, Save } from "lucide-react";
import { useState } from "react";

import { socialIcons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/textarea";
import { useAdminSocialLinks, useSaveSocialLinks } from "@/hooks/use-admin-content";
import { ApiError } from "@/lib/api-error";
import type { SocialPlatform } from "@/types/content";

/**
 * Social links editor.
 *
 * Saves the whole set in one request. Per-row saving would mean reordering
 * produced a burst of writes and a half-applied order if one failed.
 */
export function SocialLinksForm() {
  const { data, isPending, isError } = useAdminSocialLinks();
  const save = useSaveSocialLinks();

  if (isPending) {
    return <p className="font-mono text-[0.6875rem] text-content-muted">Loading links...</p>;
  }

  if (isError || !data) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
        Could not load social links. Check that the API is running.
      </p>
    );
  }

  return <SocialLinkRows key={data.map((l) => l.url ?? "").join("|")} initial={data} save={save} />;
}

function SocialLinkRows({
  initial,
  save,
}: {
  initial: NonNullable<ReturnType<typeof useAdminSocialLinks>["data"]>;
  save: ReturnType<typeof useSaveSocialLinks>;
}) {
  const [rows, setRows] = useState(initial);
  const [touched, setTouched] = useState(false);

  function update(platform: SocialPlatform, patch: Partial<(typeof rows)[number]>) {
    setTouched(true);
    setRows((current) =>
      current.map((row) => (row.platform === platform ? { ...row, ...patch } : row)),
    );
  }

  const error = save.error instanceof ApiError ? save.error.message : null;

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p
          role="alert"
          className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] text-accent-red"
        >
          {error}
        </p>
      )}

      <div className="rounded-lg border border-line-subtle bg-surface-raised">
        <ul>
          {rows.map((row, index) => {
            const Icon = socialIcons[row.platform];
            return (
              <li
                key={row.platform}
                className="flex flex-wrap items-center gap-3 border-b border-line-subtle p-3 last:border-0"
              >
                <Icon aria-hidden className="size-4 shrink-0 text-content-muted" />
                <span className="label-mono w-20 shrink-0 text-content-secondary">{row.label}</span>

                <Input
                  type="url"
                  aria-label={`${row.label} URL`}
                  placeholder={`https://...`}
                  className="min-w-0 flex-1"
                  value={row.url ?? ""}
                  onChange={(event) => update(row.platform, { url: event.target.value || null })}
                />

                <label className="flex shrink-0 cursor-pointer items-center gap-1.5">
                  <Checkbox
                    checked={row.visible}
                    onChange={(event) => update(row.platform, { visible: event.target.checked })}
                  />
                  <span className="label-mono text-content-muted">Visible</span>
                </label>

                <input type="hidden" value={index} readOnly />
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="primary"
          disabled={save.isPending || !touched}
          onClick={() =>
            save.mutate(
              rows.map((row, index) => ({
                platform: row.platform,
                url: row.url,
                visible: row.visible,
                position: index,
              })),
            )
          }
        >
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
          {save.isPending ? "Saving..." : "Save links"}
        </Button>

        {save.isSuccess && !touched && (
          <span className="label-mono flex items-center gap-1.5 text-accent-green">
            <Check className="size-3.5" />
            Saved
          </span>
        )}
      </div>

      <p className="font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        A link with no URL still appears in the hero and footer as a dimmed, inert icon, so the row
        keeps its shape. Uncheck Visible to remove it entirely without losing the URL.
      </p>
    </div>
  );
}

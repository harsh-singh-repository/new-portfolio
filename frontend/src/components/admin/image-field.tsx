"use client";

import { ImageUp, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { uploadFile } from "@/lib/api/admin-content";
import { ApiError } from "@/lib/api-error";

/**
 * Image input: paste a URL, or upload a file.
 *
 * Both paths exist on purpose. Uploading is convenient, but local-disk storage
 * does not survive an ephemeral host, so being able to point at an image
 * hosted elsewhere is the reliable option in production.
 */
export function ImageField({
  label,
  value,
  onChange,
  hint,
  kind = "image",
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  hint?: string;
  kind?: "image" | "document";
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const result = await uploadFile(file, kind);
      onChange(result.url);
    } catch (uploadError) {
      setError(uploadError instanceof ApiError ? uploadError.message : "The upload failed.");
    } finally {
      setUploading(false);
      // Allow re-selecting the same file after a failure.
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error ?? undefined}>
      <div className="flex items-start gap-3">
        {kind === "image" && value && (
          <div className="relative size-14 shrink-0 overflow-hidden rounded border border-line-default bg-surface-inset">
            {/* `unoptimized` because the source is arbitrary and may not be in
                the Next image allowlist; this is a small admin preview. */}
            <Image src={value} alt="" fill sizes="56px" unoptimized className="object-cover" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <Input
            id={id}
            type="url"
            placeholder="https://..."
            value={value ?? ""}
            onChange={(event) => onChange(event.target.value || null)}
          />

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={
                kind === "image"
                  ? "image/png,image/jpeg,image/gif,image/webp,image/avif"
                  : "image/*,application/pdf"
              }
              className="hidden"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <Loader2 className="animate-spin" /> : <ImageUp />}
              {uploading ? "Uploading..." : "Upload"}
            </Button>

            {value && (
              <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
                <X />
                Clear
              </Button>
            )}
          </div>
        </div>
      </div>
    </Field>
  );
}

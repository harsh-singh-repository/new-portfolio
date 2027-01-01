"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, Loader2, Pencil, Save, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { previewMarkdown } from "@/app/actions/preview-markdown";
import { ImageField } from "@/components/admin/image-field";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Checkbox, Select, Textarea } from "@/components/ui/textarea";
import { useCreateBlog, useDeleteBlog, useUpdateBlog } from "@/hooks/use-admin-blogs";
import { fieldErrors } from "@/hooks/use-auth";
import type { AdminBlog } from "@/lib/api/admin-blogs";
import { ApiError } from "@/lib/api-error";
import { cn } from "@/lib/utils";

const schema = z.object({
  title: z.string().trim().min(1, "Give the article a title.").max(180),
  slug: z.string().trim().max(80),
  description: z.string().trim().min(1, "Add a short summary.").max(300),
  content: z.string(),
  coverImageUrl: z.string().nullable(),
  tagsText: z.string(),
  featured: z.boolean(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  publishedAt: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
});

type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  title: "",
  slug: "",
  description: "",
  content: "",
  coverImageUrl: null,
  tagsText: "",
  featured: false,
  status: "DRAFT",
  publishedAt: "",
  seoTitle: "",
  seoDescription: "",
};

/** `datetime-local` wants `YYYY-MM-DDTHH:mm` in local time, not an ISO string. */
function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toFormValues(post: AdminBlog): FormValues {
  return {
    title: post.title,
    slug: post.slug,
    description: post.description,
    content: post.content,
    coverImageUrl: post.coverImageUrl,
    tagsText: post.tags.join(", "),
    featured: post.featured,
    status: post.status,
    publishedAt: toDateTimeLocal(post.publishedAt),
    seoTitle: post.seoTitle ?? "",
    seoDescription: post.seoDescription ?? "",
  };
}

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
    .slice(0, 10);
}

export function BlogEditor({
  post,
  suggestions,
  onClose,
}: {
  post?: AdminBlog;
  suggestions: string[];
  onClose: () => void;
}) {
  const create = useCreateBlog();
  const update = useUpdateBlog();
  const remove = useDeleteBlog();

  const [tab, setTab] = useState<"write" | "preview">("write");
  const [preview, setPreview] = useState<{ html: string; error?: string } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEditing = post !== undefined;
  const pending = create.isPending || update.isPending || remove.isPending;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: post ? toFormValues(post) : EMPTY,
  });

  const content = useWatch({ control, name: "content" });
  const tagsText = useWatch({ control, name: "tagsText" });

  /**
   * Render the preview when the tab is open, debounced.
   *
   * Without the debounce every keystroke would be a server round trip. The
   * timer is cleared on change, so only a pause in typing triggers a render.
   */
  useEffect(() => {
    if (tab !== "preview") return;

    let cancelled = false;

    // State is set inside the timer callback rather than in the effect body.
    // A synchronous setState here would schedule a second render pass on
    // every keystroke, which is exactly what the debounce exists to avoid.
    const timer = setTimeout(() => {
      setPreviewing(true);
      void previewMarkdown(content ?? "")
        .then((result) => {
          if (cancelled) return;
          setPreview(result);
        })
        .finally(() => {
          if (!cancelled) setPreviewing(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, content]);

  const activeError = create.error ?? update.error ?? remove.error;
  const serverErrors = fieldErrors(activeError);
  const formError =
    activeError instanceof ApiError && Object.keys(serverErrors).length === 0
      ? activeError.message
      : null;

  const err = (field: keyof FormValues) => errors[field]?.message ?? serverErrors[field];

  const onSubmit = handleSubmit((values) => {
    const payload = {
      title: values.title,
      // An empty slug means "derive it"; sending "" would fail the pattern.
      ...(values.slug ? { slug: values.slug } : {}),
      description: values.description,
      content: values.content,
      coverImageUrl: values.coverImageUrl,
      tags: parseTags(values.tagsText),
      featured: values.featured,
      status: values.status,
      publishedAt: values.publishedAt ? new Date(values.publishedAt).toISOString() : null,
      seoTitle: values.seoTitle || null,
      seoDescription: values.seoDescription || null,
    };

    if (isEditing) {
      update.mutate({ id: post.id, input: payload }, { onSuccess: onClose });
    } else {
      create.mutate(payload, { onSuccess: onClose });
    }
  });

  const currentTags = parseTags(tagsText ?? "");
  const unusedSuggestions = suggestions.filter((tag) => !currentTags.includes(tag));

  return (
    <div className="rounded-lg border border-line-default bg-surface-raised p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-content-primary">
          {isEditing ? `Edit "${post.title}"` : "New article"}
        </h2>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close editor">
          <X />
        </Button>
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] text-accent-red"
          >
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Title" htmlFor="title" error={err("title")}>
            <Input id="title" invalid={Boolean(err("title"))} {...register("title")} />
          </Field>
          <Field label="Status" htmlFor="status" error={err("status")}>
            <Select id="status" className="sm:w-36" {...register("status")}>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </Field>
        </div>

        <Field
          label="Summary"
          htmlFor="description"
          hint="Shown in listings and used as the meta description."
          error={err("description")}
        >
          <Textarea
            id="description"
            rows={2}
            invalid={Boolean(err("description"))}
            {...register("description")}
          />
        </Field>

        {/* Write / preview */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <span className="label-mono text-content-secondary">Content</span>
            <div
              role="tablist"
              aria-label="Editor mode"
              className="flex gap-0.5 rounded-md border border-line-default bg-surface-inset p-0.5"
            >
              {(["write", "preview"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={tab === mode}
                  onClick={() => setTab(mode)}
                  className={cn(
                    "flex items-center gap-1.5 rounded px-2 py-1 text-[0.6875rem] font-medium capitalize transition-colors",
                    tab === mode
                      ? "bg-surface-raised text-content-primary"
                      : "text-content-muted hover:text-content-secondary",
                  )}
                >
                  {mode === "write" ? <Pencil className="size-3" /> : <Eye className="size-3" />}
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {tab === "write" ? (
            <Textarea
              id="content"
              rows={18}
              spellCheck={false}
              className="font-mono text-xs"
              placeholder={"# Heading\n\nMarkdown, with GFM tables and fenced code blocks."}
              {...register("content")}
            />
          ) : (
            <div className="min-h-[18rem] rounded-md border border-line-default bg-surface-inset p-4">
              {previewing && (
                <p className="font-mono text-[0.6875rem] text-content-muted">Rendering...</p>
              )}
              {!previewing && preview?.error && (
                <p className="font-mono text-[0.6875rem] text-accent-red">{preview.error}</p>
              )}
              {!previewing && !preview?.error && preview?.html && (
                // Rendered by the same server pipeline as the published
                // article, sanitizer included.
                <div className="prose" dangerouslySetInnerHTML={{ __html: preview.html }} />
              )}
              {!previewing && !preview?.error && !preview?.html && (
                <p className="font-mono text-[0.6875rem] text-content-muted">
                  Nothing to preview yet.
                </p>
              )}
            </div>
          )}
        </div>

        <Controller
          control={control}
          name="coverImageUrl"
          render={({ field }) => (
            <ImageField
              label="Cover image"
              value={field.value}
              onChange={field.onChange}
              hint="16:9 works best. Used on the article page and in Open Graph previews."
            />
          )}
        />

        <Field
          label="Tags"
          htmlFor="tagsText"
          hint="Comma separated. New tags are created automatically."
          error={err("tagsText")}
        >
          <Input id="tagsText" {...register("tagsText")} />
        </Field>

        {unusedSuggestions.length > 0 && (
          <div className="-mt-2 flex flex-wrap items-center gap-1.5">
            <span className="label-mono text-content-faint">Existing</span>
            {unusedSuggestions.slice(0, 12).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setValue("tagsText", [...currentTags, tag].join(", "), {
                    shouldDirty: true,
                  })
                }
                className="label-mono rounded border border-line-subtle px-1.5 py-1 text-content-muted transition-colors hover:border-line-strong hover:text-content-primary"
              >
                + {tag}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Publication date"
            htmlFor="publishedAt"
            hint="Leave empty to stamp on first publish. A future date schedules it."
            error={err("publishedAt")}
          >
            <Input id="publishedAt" type="datetime-local" {...register("publishedAt")} />
          </Field>

          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox {...register("featured")} />
              <span className="label-mono text-content-secondary">Featured article</span>
            </label>
          </div>
        </div>

        <details className="rounded-md border border-line-subtle bg-surface-inset p-3">
          <summary className="label-mono cursor-pointer text-content-secondary">
            SEO overrides
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            <Field
              label="SEO title"
              htmlFor="seoTitle"
              hint="Defaults to the article title."
              error={err("seoTitle")}
            >
              <Input id="seoTitle" {...register("seoTitle")} />
            </Field>
            <Field
              label="SEO description"
              htmlFor="seoDescription"
              hint="Defaults to the summary."
              error={err("seoDescription")}
            >
              <Textarea id="seoDescription" rows={2} {...register("seoDescription")} />
            </Field>
            <Field
              label="Slug"
              htmlFor="slug"
              hint="Changing this changes the public URL and breaks existing links."
              error={err("slug")}
            >
              <Input id="slug" placeholder="derived-from-title" {...register("slug")} />
            </Field>
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-4">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {isEditing ? "Save changes" : "Create article"}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>

          {isEditing && (
            <div className="ml-auto flex items-center gap-2">
              {confirmDelete ? (
                <>
                  <span className="label-mono text-accent-red">Delete permanently?</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={pending}
                    className="border-accent-red/40 text-accent-red"
                    onClick={() => remove.mutate(post.id, { onSuccess: onClose })}
                  >
                    Yes, delete
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    No
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 />
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

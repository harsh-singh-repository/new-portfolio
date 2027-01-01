"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, Trash2, X } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";

import { ImageField } from "@/components/admin/image-field";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Checkbox, Select, Textarea } from "@/components/ui/textarea";
import { fieldErrors } from "@/hooks/use-auth";
import { useCreateProject, useDeleteProject, useUpdateProject } from "@/hooks/use-admin-content";
import type { AdminProject } from "@/lib/api/admin-content";
import { ApiError } from "@/lib/api-error";

const schema = z.object({
  name: z.string().trim().min(1, "Give the project a name.").max(120),
  description: z.string().trim().min(1, "Add a short description.").max(300),
  longDescription: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  techStackText: z.string(),
  githubUrl: z.string().nullable(),
  liveUrl: z.string().nullable(),
  featured: z.boolean(),
  // Plain `number`, not `z.coerce.number()`: coercion widens the schema's
  // input type to `unknown`, which no longer matches the resolver's generic.
  // The numeric input registers with `valueAsNumber` instead.
  position: z.number().int().min(0).max(9999),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  name: "",
  description: "",
  longDescription: null,
  coverImageUrl: null,
  techStackText: "",
  githubUrl: null,
  liveUrl: null,
  featured: false,
  position: 0,
  status: "DRAFT",
};

function toFormValues(project: AdminProject): FormValues {
  return {
    name: project.name,
    description: project.description,
    longDescription: project.longDescription,
    coverImageUrl: project.coverImageUrl,
    // Edited as a comma-separated string; far less fiddly than a chip input
    // for a field that holds a handful of short labels.
    techStackText: project.techStack.join(", "),
    githubUrl: project.githubUrl,
    liveUrl: project.liveUrl,
    featured: project.featured,
    position: project.position,
    status: project.status,
  };
}

function parseTechStack(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 20);
}

export function ProjectEditor({
  project,
  onClose,
}: {
  /** Omitted when creating. */
  project?: AdminProject;
  onClose: () => void;
}) {
  const create = useCreateProject();
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEditing = project !== undefined;
  const pending = create.isPending || update.isPending || remove.isPending;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: project ? toFormValues(project) : EMPTY,
  });

  const activeError = create.error ?? update.error ?? remove.error;
  const serverErrors = fieldErrors(activeError);
  const formError =
    activeError instanceof ApiError && Object.keys(serverErrors).length === 0
      ? activeError.message
      : null;

  const err = (field: keyof FormValues) => errors[field]?.message ?? serverErrors[field];

  const onSubmit = handleSubmit((values) => {
    const payload = {
      name: values.name,
      description: values.description,
      longDescription: values.longDescription,
      coverImageUrl: values.coverImageUrl,
      techStack: parseTechStack(values.techStackText),
      githubUrl: values.githubUrl,
      liveUrl: values.liveUrl,
      featured: values.featured,
      position: values.position,
      status: values.status,
    };

    if (isEditing) {
      update.mutate({ id: project.id, input: payload }, { onSuccess: onClose });
    } else {
      create.mutate(payload, { onSuccess: onClose });
    }
  });

  return (
    <div className="rounded-lg border border-line-default bg-surface-raised p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-content-primary">
          {isEditing ? `Edit ${project.name}` : "New project"}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" error={err("name")}>
            <Input id="name" invalid={Boolean(err("name"))} {...register("name")} />
          </Field>
          <Field label="Status" htmlFor="status" error={err("status")}>
            <Select id="status" {...register("status")}>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </Field>
        </div>

        <Field
          label="Card description"
          htmlFor="description"
          hint="One or two lines. Shown on the project card."
          error={err("description")}
        >
          <Textarea
            id="description"
            rows={2}
            invalid={Boolean(err("description"))}
            {...register("description")}
          />
        </Field>

        <Field
          label="Technologies"
          htmlFor="techStackText"
          hint="Comma separated, e.g. Next.js, Prisma, PostgreSQL."
          error={err("techStackText")}
        >
          <Input id="techStackText" {...register("techStackText")} />
        </Field>

        <Controller
          control={control}
          name="coverImageUrl"
          render={({ field }) => (
            <ImageField
              label="Cover image"
              value={field.value}
              onChange={field.onChange}
              hint="16:9 works best. Without one, the card shows a textured monogram."
            />
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Repository URL" htmlFor="githubUrl" error={err("githubUrl")}>
            <Input
              id="githubUrl"
              type="url"
              placeholder="https://github.com/..."
              invalid={Boolean(err("githubUrl"))}
              {...register("githubUrl", {
                setValueAs: (v: string) => (v === "" ? null : v),
              })}
            />
          </Field>
          <Field label="Live demo URL" htmlFor="liveUrl" error={err("liveUrl")}>
            <Input
              id="liveUrl"
              type="url"
              placeholder="https://..."
              invalid={Boolean(err("liveUrl"))}
              {...register("liveUrl", { setValueAs: (v: string) => (v === "" ? null : v) })}
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-end gap-5">
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox {...register("featured")} />
            <span className="label-mono text-content-secondary">Featured on homepage</span>
          </label>

          <Field label="Order" htmlFor="position" error={err("position")}>
            <Input
              id="position"
              type="number"
              min={0}
              className="w-24"
              invalid={Boolean(err("position"))}
              {...register("position", { valueAsNumber: true })}
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-4">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {isEditing ? "Save changes" : "Create project"}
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
                    onClick={() => remove.mutate(project.id, { onSuccess: onClose })}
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

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Check, Loader2, Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Checkbox, Select, Textarea } from "@/components/ui/textarea";
import {
  useCreateComponent,
  useDeleteComponent,
  useUpdateComponent,
} from "@/hooks/use-admin-components";
import { fieldErrors } from "@/hooks/use-auth";
import type { AdminComponent } from "@/lib/api/admin-components";
import { CATEGORY_LABELS } from "@/lib/api/components";
import { ApiError } from "@/lib/api-error";
import { previewConfigSchema } from "@/lib/preview-config";
import { isRegistryRef, listRegistryRefs, resolveRegistryEntry } from "@/registry";
import type { ComponentCategory } from "@/types/content";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ComponentCategory[];

const schema = z.object({
  name: z.string().trim().min(1, "Give the component a name.").max(80),
  slug: z.string().trim().max(80),
  description: z.string().trim().min(1, "Add a one line description.").max(300),
  category: z.string().min(1),
  registryRef: z.string().trim().min(1, "Pick a registry implementation."),
  dependenciesText: z.string(),
  installCommand: z.string(),
  usageExample: z.string(),
  previewConfigText: z.string(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  featured: z.boolean(),
  position: z.number().int().min(0).max(9999),
});

type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  name: "",
  slug: "",
  description: "",
  category: "OTHER",
  registryRef: "",
  dependenciesText: "",
  installCommand: "",
  usageExample: "",
  previewConfigText: "",
  status: "DRAFT",
  featured: false,
  position: 0,
};

function toFormValues(component: AdminComponent): FormValues {
  return {
    name: component.name,
    slug: component.slug,
    description: component.description,
    category: component.category,
    registryRef: component.registryRef,
    dependenciesText: component.dependencies.join(", "),
    installCommand: component.installCommand ?? "",
    usageExample: component.usageExample ?? "",
    previewConfigText: component.previewConfig
      ? JSON.stringify(component.previewConfig, null, 2)
      : "",
    status: component.status,
    featured: component.featured,
    position: component.position,
  };
}

export function ComponentEditor({
  component,
  onClose,
}: {
  component?: AdminComponent;
  onClose: () => void;
}) {
  const create = useCreateComponent();
  const update = useUpdateComponent();
  const remove = useDeleteComponent();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  const isEditing = component !== undefined;
  const pending = create.isPending || update.isPending || remove.isPending;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: component ? toFormValues(component) : EMPTY,
  });

  const registryRef = useWatch({ control, name: "registryRef" });
  const refs = listRegistryRefs();
  const entry = registryRef ? resolveRegistryEntry(registryRef) : null;

  const activeError = create.error ?? update.error ?? remove.error;
  const serverErrors = fieldErrors(activeError);
  const formError =
    activeError instanceof ApiError && Object.keys(serverErrors).length === 0
      ? activeError.message
      : null;

  const err = (field: keyof FormValues) => errors[field]?.message ?? serverErrors[field];

  const onSubmit = handleSubmit((values) => {
    // Validated here so a malformed config is a form error, not a 422 from
    // the API with a less helpful message.
    let previewConfig: unknown = null;
    if (values.previewConfigText.trim()) {
      try {
        const parsed: unknown = JSON.parse(values.previewConfigText);
        const result = previewConfigSchema.safeParse(parsed);
        if (!result.success) {
          setConfigError(result.error.issues[0]?.message ?? "Invalid preview configuration.");
          return;
        }
        previewConfig = result.data;
      } catch {
        setConfigError("That is not valid JSON.");
        return;
      }
    }
    setConfigError(null);

    const payload = {
      name: values.name,
      ...(values.slug ? { slug: values.slug } : {}),
      description: values.description,
      category: values.category as ComponentCategory,
      registryRef: values.registryRef,
      dependencies: values.dependenciesText
        .split(",")
        .map((dependency) => dependency.trim())
        .filter(Boolean)
        .slice(0, 20),
      installCommand: values.installCommand || null,
      usageExample: values.usageExample || null,
      previewConfig,
      status: values.status,
      featured: values.featured,
      position: values.position,
    };

    if (isEditing) {
      update.mutate({ id: component.id, input: payload }, { onSuccess: onClose });
    } else {
      create.mutate(payload, { onSuccess: onClose });
    }
  });

  return (
    <div className="rounded-lg border border-line-default bg-surface-raised p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-content-primary">
          {isEditing ? `Edit ${component.name}` : "New component"}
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
          <Field label="Category" htmlFor="category" error={err("category")}>
            <Select id="category" {...register("category")}>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Description" htmlFor="description" error={err("description")}>
          <Textarea
            id="description"
            rows={2}
            invalid={Boolean(err("description"))}
            {...register("description")}
          />
        </Field>

        {/*
          A picker, not a free-text box. The reference must match a component
          the frontend actually ships, and typing it by hand is the only way
          to get a published entry whose preview cannot resolve.
        */}
        <Field
          label="Registry implementation"
          htmlFor="registryRef"
          hint="Implementations live in frontend/src/registry and are added in code."
          error={err("registryRef")}
        >
          <Select
            id="registryRef"
            invalid={Boolean(err("registryRef"))}
            {...register("registryRef")}
          >
            <option value="">Select an implementation...</option>
            {refs.map((ref) => (
              <option key={ref} value={ref}>
                {ref}
              </option>
            ))}
            {/* Keep an unknown stored value selectable so editing an entry
                does not silently rewrite its reference. */}
            {registryRef && !isRegistryRef(registryRef) && (
              <option value={registryRef}>{registryRef} (not registered)</option>
            )}
          </Select>
        </Field>

        {registryRef && (
          <div className={cnStatus(Boolean(entry))} role={entry ? undefined : "alert"}>
            {entry ? (
              <>
                <Check className="size-3.5 shrink-0" />
                <span>
                  Resolves to <code>{entry.sourcePath}</code>
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>
                  No implementation is registered for this reference. The documentation page will
                  render a notice instead of a preview.
                </span>
              </>
            )}
          </div>
        )}

        {entry && entry.dependencies.length > 0 && (
          <div className="-mt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setValue("dependenciesText", entry.dependencies.join(", "), {
                  shouldDirty: true,
                })
              }
            >
              Use registry dependencies ({entry.dependencies.length})
            </Button>
          </div>
        )}

        <Field
          label="Dependencies"
          htmlFor="dependenciesText"
          hint="Comma separated npm packages."
          error={err("dependenciesText")}
        >
          <Input id="dependenciesText" {...register("dependenciesText")} />
        </Field>

        <Field
          label="Install command"
          htmlFor="installCommand"
          hint="Optional. Derived from the dependencies when left empty."
          error={err("installCommand")}
        >
          <Input
            id="installCommand"
            placeholder="npm install ..."
            {...register("installCommand")}
          />
        </Field>

        <Field
          label="Usage example"
          htmlFor="usageExample"
          hint="Optional TSX snippet shown above the source."
          error={err("usageExample")}
        >
          <Textarea
            id="usageExample"
            rows={6}
            spellCheck={false}
            className="font-mono text-xs"
            {...register("usageExample")}
          />
        </Field>

        <Field
          label="Preview controls"
          htmlFor="previewConfigText"
          hint='JSON, e.g. {"controls":[{"type":"select","name":"variant","options":["primary","ghost"]}]}'
          error={configError ?? err("previewConfigText")}
        >
          <Textarea
            id="previewConfigText"
            rows={8}
            spellCheck={false}
            className="font-mono text-xs"
            invalid={Boolean(configError)}
            {...register("previewConfigText")}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" htmlFor="status" error={err("status")}>
            <Select id="status" {...register("status")}>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </Field>
          <Field label="Order" htmlFor="position" error={err("position")}>
            <Input
              id="position"
              type="number"
              min={0}
              {...register("position", { valueAsNumber: true })}
            />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox {...register("featured")} />
              <span className="label-mono text-content-secondary">Featured</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-4">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />}
            {isEditing ? "Save changes" : "Create component"}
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
                    onClick={() => remove.mutate(component.id, { onSuccess: onClose })}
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

/** Status strip under the registry picker. */
function cnStatus(ok: boolean): string {
  return [
    "-mt-2 flex items-start gap-2 rounded-md border px-3 py-2 font-mono text-[0.6875rem] leading-relaxed",
    ok
      ? "border-accent-green/30 bg-accent-green/5 text-accent-green"
      : "border-accent-red/30 bg-accent-red/5 text-accent-red",
  ].join(" ");
}

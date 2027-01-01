"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, Save } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { ImageField } from "@/components/admin/image-field";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/textarea";
import { fieldErrors } from "@/hooks/use-auth";
import { useAdminProfile, useUpdateProfile } from "@/hooks/use-admin-content";
import { ApiError } from "@/lib/api-error";

/** Mirrors the server schema. The backend validates independently. */
const schema = z.object({
  name: z.string().trim().min(1, "Your name cannot be empty.").max(120),
  role: z.string().trim().min(1, "Add a role.").max(120),
  intro: z.string().trim().min(1, "Add an introduction.").max(400),
  // Optional details: empty is a legitimate "not published yet" state, and
  // requiring them would make the form unsubmittable until every one happened
  // to be filled in.
  bio: z.string().trim().max(2000),
  location: z.string().trim().max(120),
  email: z.union([z.email("Enter a valid email address."), z.literal("")]),
  availability: z.enum(["AVAILABLE", "OPEN_TO_OFFERS", "UNAVAILABLE"]),
  availabilityLabel: z.string().trim().min(1).max(60),
  avatarUrl: z.string().nullable(),
  resumeUrl: z.string().nullable(),
  bookingUrl: z.string().nullable(),
});

type FormValues = z.infer<typeof schema>;

const AVAILABILITY_OPTIONS = [
  { value: "AVAILABLE", label: "Available for work" },
  { value: "OPEN_TO_OFFERS", label: "Open to offers" },
  { value: "UNAVAILABLE", label: "Not available" },
] as const;

export function ProfileForm() {
  const { data: profile, isPending, isError } = useAdminProfile();
  const save = useUpdateProfile();

  if (isPending) {
    return <p className="font-mono text-[0.6875rem] text-content-muted">Loading profile...</p>;
  }

  if (isError || !profile) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
        Could not load the profile. Check that the API is running.
      </p>
    );
  }

  // Keyed on `updatedAt` so a successful save re-seeds the form with the
  // values the server actually stored, rather than leaving the local copy.
  return <ProfileFields key={profile.updatedAt} profile={profile} save={save} />;
}

function ProfileFields({
  profile,
  save,
}: {
  profile: NonNullable<ReturnType<typeof useAdminProfile>["data"]>;
  save: ReturnType<typeof useUpdateProfile>;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: profile.name,
      role: profile.role,
      intro: profile.intro,
      bio: profile.bio,
      location: profile.location,
      email: profile.email,
      availability: profile.availability,
      availabilityLabel: profile.availabilityLabel,
      avatarUrl: profile.avatarUrl,
      resumeUrl: profile.resumeUrl,
      bookingUrl: profile.bookingUrl,
    },
  });

  const serverErrors = fieldErrors(save.error);
  const formError =
    save.error instanceof ApiError && Object.keys(serverErrors).length === 0
      ? save.error.message
      : null;

  const err = (field: keyof FormValues) => errors[field]?.message ?? serverErrors[field];

  return (
    <form
      onSubmit={handleSubmit((values) => save.mutate(values))}
      noValidate
      className="flex flex-col gap-3"
    >
      {formError && (
        <p
          role="alert"
          className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] text-accent-red"
        >
          {formError}
        </p>
      )}

      <section className="rounded-lg border border-line-subtle bg-surface-raised p-4">
        <h2 className="mb-4 text-sm font-medium text-content-primary">Identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" error={err("name")}>
            <Input id="name" invalid={Boolean(err("name"))} {...register("name")} />
          </Field>
          <Field label="Role" htmlFor="role" error={err("role")}>
            <Input id="role" invalid={Boolean(err("role"))} {...register("role")} />
          </Field>
        </div>

        <div className="mt-4">
          <Field
            label="Hero introduction"
            htmlFor="intro"
            hint="One or two sentences, shown directly under your name."
            error={err("intro")}
          >
            <Textarea id="intro" rows={3} invalid={Boolean(err("intro"))} {...register("intro")} />
          </Field>
        </div>

        <div className="mt-4">
          <Field
            label="Bio"
            htmlFor="bio"
            hint="Longer form, used on the resume page."
            error={err("bio")}
          >
            <Textarea id="bio" rows={5} invalid={Boolean(err("bio"))} {...register("bio")} />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-line-subtle bg-surface-raised p-4">
        <h2 className="mb-4 text-sm font-medium text-content-primary">Contact</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Location" htmlFor="location" error={err("location")}>
            <Input id="location" invalid={Boolean(err("location"))} {...register("location")} />
          </Field>
          <Field label="Email" htmlFor="email" error={err("email")}>
            <Input id="email" type="email" invalid={Boolean(err("email"))} {...register("email")} />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Availability" htmlFor="availability" error={err("availability")}>
            <Select id="availability" {...register("availability")}>
              {AVAILABILITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Availability label"
            htmlFor="availabilityLabel"
            hint="The text next to the status dot."
            error={err("availabilityLabel")}
          >
            <Input
              id="availabilityLabel"
              invalid={Boolean(err("availabilityLabel"))}
              {...register("availabilityLabel")}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-line-subtle bg-surface-raised p-4">
        <h2 className="mb-4 text-sm font-medium text-content-primary">Media and links</h2>

        <Controller
          control={control}
          name="avatarUrl"
          render={({ field }) => (
            <ImageField
              label="Profile image"
              value={field.value}
              onChange={field.onChange}
              hint="Square works best. Leave empty to show the monogram tile."
            />
          )}
        />

        <div className="mt-4">
          <Controller
            control={control}
            name="resumeUrl"
            render={({ field }) => (
              <ImageField
                label="Resume"
                kind="document"
                value={field.value}
                onChange={field.onChange}
                hint="PDF. Powers the Resume page and the hero download button."
              />
            )}
          />
        </div>

        <div className="mt-4">
          <Field
            label="Booking link"
            htmlFor="bookingUrl"
            hint="Cal.com, Calendly or similar. Powers the Book a call button."
            error={err("bookingUrl")}
          >
            <Input
              id="bookingUrl"
              type="url"
              placeholder="https://cal.com/..."
              invalid={Boolean(err("bookingUrl"))}
              {...register("bookingUrl", {
                setValueAs: (value: string) => (value === "" ? null : value),
              })}
            />
          </Field>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={save.isPending || !isDirty}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
          {save.isPending ? "Saving..." : "Save profile"}
        </Button>

        {save.isSuccess && !isDirty && (
          <span className="label-mono flex items-center gap-1.5 text-accent-green">
            <Check className="size-3.5" />
            Saved
          </span>
        )}
      </div>
    </form>
  );
}

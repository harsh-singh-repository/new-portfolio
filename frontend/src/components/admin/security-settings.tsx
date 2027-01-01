"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, LogOut } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { fieldErrors, useChangePassword, useLogoutEverywhere } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api-error";

/** Mirrors the server schema; the backend still validates independently. */
const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(12, "Use at least 12 characters."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords do not match.",
  });

type FormValues = z.infer<typeof schema>;

export function SecuritySettings() {
  const change = useChangePassword();
  const signOutEverywhere = useLogoutEverywhere();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const serverErrors = fieldErrors(change.error);
  const formError =
    change.error instanceof ApiError && Object.keys(serverErrors).length === 0
      ? change.error.message
      : null;

  const busy = isSubmitting || change.isPending;

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-lg border border-line-subtle bg-surface-raised p-4">
        <h2 className="text-sm font-medium text-content-primary">Change password</h2>
        <p className="mt-1 text-xs leading-relaxed text-content-muted">
          Changing your password signs out every device, including this one.
        </p>

        <form
          onSubmit={handleSubmit((values) => change.mutate(values))}
          noValidate
          className="mt-4 flex max-w-sm flex-col gap-4"
        >
          {formError && (
            <p
              role="alert"
              className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] text-accent-red"
            >
              {formError}
            </p>
          )}

          <Field
            label="Current password"
            htmlFor="currentPassword"
            error={errors.currentPassword?.message ?? serverErrors.currentPassword}
          >
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              invalid={Boolean(errors.currentPassword ?? serverErrors.currentPassword)}
              {...register("currentPassword")}
            />
          </Field>

          <Field
            label="New password"
            htmlFor="newPassword"
            hint="At least 12 characters."
            error={errors.newPassword?.message ?? serverErrors.newPassword}
          >
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              invalid={Boolean(errors.newPassword ?? serverErrors.newPassword)}
              {...register("newPassword")}
            />
          </Field>

          <Field
            label="Confirm new password"
            htmlFor="confirmPassword"
            error={errors.confirmPassword?.message ?? serverErrors.confirmPassword}
          >
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              invalid={Boolean(errors.confirmPassword ?? serverErrors.confirmPassword)}
              {...register("confirmPassword")}
            />
          </Field>

          <Button type="submit" variant="primary" disabled={busy} className="self-start">
            <KeyRound />
            {busy ? "Changing..." : "Change password"}
          </Button>
        </form>
      </section>

      <section className="rounded-lg border border-line-subtle bg-surface-raised p-4">
        <h2 className="text-sm font-medium text-content-primary">Sessions</h2>
        <p className="mt-1 max-w-prose text-xs leading-relaxed text-content-muted">
          Sign out everywhere invalidates every token already issued. Use it if you signed in on a
          device you no longer control — an ordinary sign-out only clears the cookie in this
          browser.
        </p>
        <Button
          variant="secondary"
          className="mt-4"
          onClick={() => signOutEverywhere.mutate()}
          disabled={signOutEverywhere.isPending}
        >
          <LogOut />
          {signOutEverywhere.isPending ? "Signing out..." : "Sign out everywhere"}
        </Button>
      </section>
    </div>
  );
}

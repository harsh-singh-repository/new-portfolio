"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { fieldErrors, useLogin } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api-error";

/**
 * Client-side schema.
 *
 * Mirrors the server's, purely to give immediate feedback. The backend
 * validates independently — this is a convenience, never the enforcement.
 */
const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type FormValues = z.infer<typeof schema>;

export function LoginForm() {
  const signIn = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const serverFieldErrors = fieldErrors(signIn.error);

  /**
   * A failed sign-in is shown as one message above the form rather than
   * against a field — the server deliberately does not say which half was
   * wrong, and inventing a field-level error here would contradict that.
   */
  const formError =
    signIn.error instanceof ApiError && Object.keys(serverFieldErrors).length === 0
      ? signIn.error.message
      : null;

  const onSubmit = handleSubmit((values) => {
    signIn.mutate(values);
  });

  const busy = isSubmitting || signIn.isPending;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && (
        <p
          role="alert"
          className="rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-accent-red"
        >
          {formError}
        </p>
      )}

      <Field label="Email" htmlFor="email" error={errors.email?.message ?? serverFieldErrors.email}>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          autoFocus
          placeholder="you@example.com"
          invalid={Boolean(errors.email ?? serverFieldErrors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password?.message ?? serverFieldErrors.password}
      >
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          invalid={Boolean(errors.password ?? serverFieldErrors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </Field>

      <Button type="submit" variant="primary" disabled={busy} className="mt-1 w-full">
        <LogIn />
        {busy ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

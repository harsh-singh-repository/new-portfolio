import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address.").max(255),
  // No length or complexity rule on sign-in: the only question is whether it
  // matches. Rejecting a short password here would leak the real policy.
  password: z.string().min(1, "Enter your password.").max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    newPassword: z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(200, "That is longer than 200 characters."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two passwords do not match.",
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password you have not used here before.",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

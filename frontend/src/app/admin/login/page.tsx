import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { LoginForm } from "@/components/admin/login-form";
import { getServerAdmin } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Already signed in: skip the form entirely.
  const admin = await getServerAdmin();
  if (admin) {
    redirect("/admin");
  }

  const params = await searchParams;
  const reason = typeof params.reason === "string" ? params.reason : null;

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <p className="label-mono text-content-faint">Dashboard</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-content-primary">
            Sign in
          </h1>
          <p className="mt-1.5 text-[0.8125rem] text-content-secondary">This area is private.</p>
        </div>

        {reason === "password-changed" && (
          <p className="mb-4 rounded-md border border-accent-green/30 bg-accent-green/10 px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-accent-green">
            Password changed. Sign in again with your new password.
          </p>
        )}

        <LoginForm />
      </div>
    </main>
  );
}

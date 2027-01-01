import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { getServerAdmin } from "@/lib/auth-server";

/**
 * Authentication boundary for the dashboard.
 *
 * This is the authoritative frontend check: it verifies the session against
 * the API rather than merely noting that a cookie exists, so an expired,
 * forged or revoked token is caught here.
 *
 * It is not, however, the *first* line — `src/proxy.ts` redirects
 * cookie-less requests before rendering begins. That matters because App
 * Router renders a layout and its page in parallel: a `redirect()` here does
 * not prevent the page component from executing, and its markup would still
 * be serialized into the redirect response.
 *
 * Neither check is the security boundary. The API independently authenticates
 * every `/api/admin/*` request, so a guard that only hid the UI would leave
 * the data wide open.
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const admin = await getServerAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <AdminShell admin={admin}>{children}</AdminShell>;
}

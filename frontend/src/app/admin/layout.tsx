import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * Admin root.
 *
 * Deliberately contains no authentication: `/admin/login` lives under this
 * path and must stay reachable while signed out. The guard is in the
 * `(dashboard)` route group's layout, which wraps every page except login.
 */
export const metadata: Metadata = {
  title: "Admin",
  // Belt and braces alongside the route being behind auth — an admin surface
  // should never appear in a search index.
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

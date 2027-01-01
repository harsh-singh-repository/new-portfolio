import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { SecuritySettings } from "@/components/admin/security-settings";

export const metadata: Metadata = { title: "Settings" };

export default function AdminSettingsPage() {
  return (
    <>
      <AdminPageHeader title="Settings" description="Account security for the dashboard." />
      <SecuritySettings />
    </>
  );
}

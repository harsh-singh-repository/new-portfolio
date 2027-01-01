import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ComponentsManager } from "@/components/admin/components-manager";

export const metadata: Metadata = { title: "Components" };

export default function AdminComponentsPage() {
  return (
    <>
      <AdminPageHeader
        title="Components"
        description="Publish and document components from the frontend registry. Implementations stay in code; only metadata is editable here."
      />
      <ComponentsManager />
    </>
  );
}

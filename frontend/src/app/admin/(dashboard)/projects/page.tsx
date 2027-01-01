import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ProjectsManager } from "@/components/admin/projects-manager";

export const metadata: Metadata = { title: "Projects" };

export default function AdminProjectsPage() {
  return (
    <>
      <AdminPageHeader
        title="Projects"
        description="Create, edit and order the projects shown on the site."
      />
      <ProjectsManager />
    </>
  );
}

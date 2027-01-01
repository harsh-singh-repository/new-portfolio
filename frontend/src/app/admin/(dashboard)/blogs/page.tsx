import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { BlogsManager } from "@/components/admin/blogs-manager";

export const metadata: Metadata = { title: "Blogs" };

export default function AdminBlogsPage() {
  return (
    <>
      <AdminPageHeader
        title="Blogs"
        description="Write, edit and publish articles. Changes appear on the site without a redeploy."
      />
      <BlogsManager />
    </>
  );
}

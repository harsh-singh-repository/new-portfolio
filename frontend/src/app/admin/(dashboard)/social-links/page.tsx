import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { SocialLinksForm } from "@/components/admin/social-links-form";

export const metadata: Metadata = { title: "Social Links" };

export default function AdminSocialLinksPage() {
  return (
    <>
      <AdminPageHeader
        title="Social Links"
        description="The profile links shown in the hero and footer."
      />
      <SocialLinksForm />
    </>
  );
}

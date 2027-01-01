import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ProfileForm } from "@/components/admin/profile-form";

export const metadata: Metadata = { title: "Profile" };

export default function AdminProfilePage() {
  return (
    <>
      <AdminPageHeader
        title="Profile"
        description="Your name, role, bio, location, availability and resume. Changes appear on the public site immediately."
      />
      <ProfileForm />
    </>
  );
}

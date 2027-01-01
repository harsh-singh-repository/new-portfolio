import { Download } from "lucide-react";
import type { Metadata } from "next";

import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PlaceholderText } from "@/components/ui/placeholder-text";
import { placeholderProfile } from "@/data/placeholder-content";
import { fetchProfileOnServer } from "@/lib/api/content";

export const metadata: Metadata = {
  title: "Resume",
  description: "Download my resume.",
};

export default async function ResumePage() {
  const payload = await fetchProfileOnServer();
  const profile = payload?.profile ?? placeholderProfile;

  return (
    <Container>
      <PageHeader
        eyebrow="Background"
        title="Resume"
        description="The short version of what I have built and worked on."
      />

      <Reveal>
        <div className="rounded-lg border border-line-subtle bg-surface-raised p-5">
          <p className="text-sm leading-relaxed text-content-secondary">
            <PlaceholderText value={profile.bio} fallback="add a bio from the admin dashboard" />
          </p>
        </div>
      </Reveal>

      <Reveal delay={5} className="mt-3">
        {profile.resumeUrl ? (
          <div className="rounded-lg border border-line-subtle bg-surface-raised p-5">
            <p className="text-sm text-content-secondary">
              The current version is available as a PDF.
            </p>
            <Button variant="primary" className="mt-4" asChild>
              <a href={profile.resumeUrl} download target="_blank" rel="noreferrer noopener">
                <Download />
                Download resume
              </a>
            </Button>
          </div>
        ) : (
          <EmptyState
            title="No resume uploaded"
            description="Upload a PDF from the admin dashboard and it will be available here and from the hero. Work history is intentionally not invented in the meantime."
          />
        )}
      </Reveal>
    </Container>
  );
}

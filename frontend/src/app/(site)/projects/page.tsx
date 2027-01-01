import type { Metadata } from "next";

import { ProjectCard } from "@/components/home/project-card";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Reveal } from "@/components/motion/reveal";
import { EmptyState } from "@/components/ui/empty-state";
import { fetchAllProjectsOnServer } from "@/lib/api/content";

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I have designed and built.",
};

export default async function ProjectsPage() {
  // Only published projects are returned; the API enforces that, not this page.
  // All pages, not just the first: the listing endpoint defaults to 12 per page
  // and this index has no pagination UI, so a single call would quietly hide
  // every project past the twelfth.
  const projects = (await fetchAllProjectsOnServer()).sort((a, b) => a.position - b.position);

  return (
    <Container>
      <PageHeader
        eyebrow="Work"
        title="Projects"
        description="Applications, developer tools and experiments. Each entry is managed from the admin dashboard."
      />

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Projects published from the admin dashboard will appear here."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {projects.map((project, index) => (
            <Reveal key={project.id} delay={index * 5} className="h-full">
              <ProjectCard project={project} />
            </Reveal>
          ))}
        </div>
      )}
    </Container>
  );
}

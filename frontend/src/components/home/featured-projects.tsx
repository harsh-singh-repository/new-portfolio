import { ProjectCard } from "@/components/home/project-card";
import { Reveal } from "@/components/motion/reveal";
import type { Project } from "@/types/content";

export function FeaturedProjects({ projects }: { projects: Project[] }) {
  if (projects.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-xs text-content-muted">
        No featured projects yet.
      </p>
    );
  }

  return (
    // Three across on desktop: with the three featured projects this fills the
    // row exactly, where a two-column grid would strand the third on a line of
    // its own. Cards are compact enough that the covers stay legible.
    <div className="grid gap-3 sm:grid-cols-3">
      {projects.map((project, index) => (
        <Reveal key={project.id} delay={index * 5} className="h-full">
          <ProjectCard project={project} />
        </Reveal>
      ))}
    </div>
  );
}

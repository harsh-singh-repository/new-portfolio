"use client";

import { ChevronDown, ChevronUp, Plus, Star } from "lucide-react";
import { useState } from "react";

import { ProjectEditor } from "@/components/admin/project-editor";
import { Button } from "@/components/ui/button";
import { useAdminProjects, useReorderProjects } from "@/hooks/use-admin-content";
import type { AdminProject } from "@/lib/api/admin-content";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<AdminProject["status"], string> = {
  PUBLISHED: "text-accent-green",
  DRAFT: "text-content-muted",
  ARCHIVED: "text-content-faint",
};

export function ProjectsManager() {
  const { data: projects, isPending, isError } = useAdminProjects();
  const reorder = useReorderProjects();
  const [editing, setEditing] = useState<AdminProject | null>(null);
  const [creating, setCreating] = useState(false);

  if (isPending) {
    return <p className="font-mono text-[0.6875rem] text-content-muted">Loading projects...</p>;
  }

  if (isError || !projects) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
        Could not load projects. Check that the API is running.
      </p>
    );
  }

  /** Swap two entries and persist the whole resulting order. */
  function move(index: number, direction: -1 | 1) {
    if (!projects) return;
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;

    const next = [...projects];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);

    reorder.mutate(next.map((project, position) => ({ id: project.id, position })));
  }

  if (creating) {
    return <ProjectEditor onClose={() => setCreating(false)} />;
  }

  if (editing) {
    return <ProjectEditor key={editing.id} project={editing} onClose={() => setEditing(null)} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[0.6875rem] text-content-muted">
          {projects.length} project{projects.length === 1 ? "" : "s"}
        </p>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus />
          New project
        </Button>
      </div>

      {projects.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-default px-4 py-8 text-center font-mono text-[0.6875rem] text-content-muted">
          No projects yet. Create one to see it on the site.
        </p>
      ) : (
        <ul className="rounded-lg border border-line-subtle bg-surface-raised">
          {projects.map((project, index) => (
            <li
              key={project.id}
              className="flex items-center gap-3 border-b border-line-subtle p-3 last:border-0"
            >
              <div className="flex shrink-0 flex-col">
                <button
                  type="button"
                  aria-label={`Move ${project.name} up`}
                  disabled={index === 0 || reorder.isPending}
                  onClick={() => move(index, -1)}
                  className="text-content-faint transition-colors hover:text-content-primary disabled:opacity-30"
                >
                  <ChevronUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${project.name} down`}
                  disabled={index === projects.length - 1 || reorder.isPending}
                  onClick={() => move(index, 1)}
                  className="text-content-faint transition-colors hover:text-content-primary disabled:opacity-30"
                >
                  <ChevronDown className="size-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setEditing(project)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-sm font-medium text-content-primary">{project.name}</span>
                  {project.featured && (
                    <Star
                      aria-label="Featured"
                      className="size-3 fill-accent-purple text-accent-purple"
                    />
                  )}
                  <span className={cn("label-mono", STATUS_STYLES[project.status])}>
                    {project.status.toLowerCase()}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-content-muted">{project.description}</p>
              </button>

              <Button variant="ghost" size="sm" onClick={() => setEditing(project)}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        Only published projects appear on the public site. Featured ones also appear on the
        homepage, in the order shown here.
      </p>
    </div>
  );
}

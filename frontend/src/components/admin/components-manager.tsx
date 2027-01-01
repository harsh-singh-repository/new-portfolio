"use client";

import { AlertTriangle, ExternalLink, Plus, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ComponentEditor } from "@/components/admin/component-editor";
import { Button } from "@/components/ui/button";
import { useAdminComponents } from "@/hooks/use-admin-components";
import type { AdminComponent } from "@/lib/api/admin-components";
import { CATEGORY_LABELS } from "@/lib/api/components";
import { isRegistryRef, listRegistryRefs } from "@/registry";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<AdminComponent["status"], string> = {
  PUBLISHED: "text-accent-green",
  DRAFT: "text-content-muted",
  ARCHIVED: "text-content-faint",
};

export function ComponentsManager() {
  const { data: components, isPending, isError } = useAdminComponents();
  const [editing, setEditing] = useState<AdminComponent | null>(null);
  const [creating, setCreating] = useState(false);

  if (isPending) {
    return <p className="font-mono text-[0.6875rem] text-content-muted">Loading components...</p>;
  }

  if (isError || !components) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
        Could not load components. Check that the API is running.
      </p>
    );
  }

  if (creating) return <ComponentEditor onClose={() => setCreating(false)} />;
  if (editing) {
    return (
      <ComponentEditor key={editing.id} component={editing} onClose={() => setEditing(null)} />
    );
  }

  // Implementations that exist in code but have no metadata row yet.
  const claimed = new Set(components.map((component) => component.registryRef));
  const unregistered = listRegistryRefs().filter((ref) => !claimed.has(ref));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[0.6875rem] text-content-muted">
          {components.length} component{components.length === 1 ? "" : "s"}
        </p>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus />
          New component
        </Button>
      </div>

      {components.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-default px-4 py-8 text-center font-mono text-[0.6875rem] text-content-muted">
          No components yet.
        </p>
      ) : (
        <ul className="rounded-lg border border-line-subtle bg-surface-raised">
          {components.map((component) => {
            const resolved = isRegistryRef(component.registryRef);

            return (
              <li
                key={component.id}
                className="flex items-center gap-3 border-b border-line-subtle p-3 last:border-0"
              >
                <button
                  type="button"
                  onClick={() => setEditing(component)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-sm font-medium text-content-primary">
                      {component.name}
                    </span>
                    {component.featured && (
                      <Star
                        aria-label="Featured"
                        className="size-3 fill-accent-purple text-accent-purple"
                      />
                    )}
                    <span className={cn("label-mono", STATUS_STYLES[component.status])}>
                      {component.status.toLowerCase()}
                    </span>
                    <span className="label-mono text-content-faint">
                      {CATEGORY_LABELS[component.category]}
                    </span>
                    {/* Published metadata with no implementation behind it is
                        the one failure this screen must make obvious. */}
                    {!resolved && (
                      <span className="label-mono inline-flex items-center gap-1 text-accent-red">
                        <AlertTriangle className="size-3" />
                        unresolved
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-[0.6875rem] text-content-faint">
                    {component.registryRef}
                  </p>
                </button>

                {component.status === "PUBLISHED" && (
                  <Link
                    href={`/components/${component.slug}`}
                    target="_blank"
                    aria-label={`View ${component.name} on the site`}
                    className="flex size-7 items-center justify-center rounded text-content-faint transition-colors hover:bg-surface-overlay hover:text-content-primary"
                  >
                    <ExternalLink className="size-3.5" />
                  </Link>
                )}

                <Button variant="ghost" size="sm" onClick={() => setEditing(component)}>
                  Edit
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {unregistered.length > 0 && (
        <div className="rounded-lg border border-dashed border-line-default px-4 py-3">
          <p className="label-mono text-content-secondary">Available but unpublished</p>
          <p className="mt-1.5 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
            These implementations exist in the registry with no metadata row yet:
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {unregistered.map((ref) => (
              <li
                key={ref}
                className="rounded border border-line-subtle px-1.5 py-1 font-mono text-[0.6875rem] text-content-muted"
              >
                {ref}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        Implementations live in frontend/src/registry and are added in code. This screen controls
        only their metadata and whether they are published.
      </p>
    </div>
  );
}

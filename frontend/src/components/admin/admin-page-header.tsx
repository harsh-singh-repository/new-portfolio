import type { ReactNode } from "react";

export function AdminPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold tracking-tight text-content-primary">{title}</h1>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-content-secondary">
          {description}
        </p>
      </div>
      {action}
    </header>
  );
}

/**
 * Placeholder for a dashboard section whose editing UI is not built yet.
 *
 * States plainly what is missing and which phase delivers it. A section that
 * looked finished but silently did nothing would be worse than an empty one.
 */
export function PendingSection({ phase, children }: { phase: number; children: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line-default bg-surface-raised/40 px-5 py-8 text-center">
      <p className="label-mono text-content-secondary">Not built yet</p>
      <p className="mx-auto mt-2.5 max-w-md font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        {children}
      </p>
      <p className="mt-3 font-mono text-[0.6875rem] text-content-faint">Arrives in Phase {phase}</p>
    </div>
  );
}

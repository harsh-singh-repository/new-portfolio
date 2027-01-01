import { siteConfig } from "@/lib/site-config";

/**
 * Phase 1 placeholder.
 *
 * The real homepage — hero, stack, featured projects, component previews,
 * GitHub activity, Spotify activity, footer — is built in Phase 2 and wired to
 * live data in Phases 5, 8 and 9. This stub exists only so the app boots and
 * typechecks at the end of Phase 1.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-(--spacing-container) flex-col justify-center px-5 py-20">
      <p className="font-mono text-xs tracking-widest text-content-muted uppercase">
        Phase 1 · scaffold
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-content-primary">
        {siteConfig.name}
      </h1>
      <p className="mt-1 font-mono text-sm text-accent-purple-soft">{siteConfig.role}</p>
      <p className="mt-4 text-sm leading-relaxed text-content-secondary">{siteConfig.intro}</p>
      <div className="mt-8 rounded-md border border-line-default bg-surface-raised p-4">
        <p className="font-mono text-xs leading-relaxed text-content-muted">
          Frontend and backend are initialized. The designed homepage lands in Phase 2.
        </p>
      </div>
    </main>
  );
}

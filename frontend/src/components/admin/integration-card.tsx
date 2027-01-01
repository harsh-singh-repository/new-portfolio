import { SiGithub, SiSpotify } from "@icons-pack/react-simple-icons";
import { ExternalLink } from "lucide-react";
import type { ComponentType, SVGProps } from "react";

import { Button } from "@/components/ui/button";
import { env } from "@/lib/env";
import type { IntegrationSummary } from "@/lib/api/admin";
import { cn } from "@/lib/utils";

const PROVIDERS: Record<
  IntegrationSummary["provider"],
  { name: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; blurb: string }
> = {
  GITHUB: {
    name: "GitHub",
    Icon: SiGithub,
    blurb: "Profile, repositories and the contribution graph.",
  },
  SPOTIFY: {
    name: "Spotify",
    Icon: SiSpotify,
    blurb: "Live playback state and transport controls for the homepage player.",
  },
};

function relativeTime(iso: string | null): string {
  if (!iso) return "never";

  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function IntegrationCard({ integration }: { integration: IntegrationSummary }) {
  const { name, Icon, blurb } = PROVIDERS[integration.provider];

  /**
   * Five states, not two.
   *
   * "Connected with a recorded error" is the one that matters most:
   * credentials are valid and stored, but calls are failing. Showing a green
   * "Connected" there is actively misleading — the widget is dead and the
   * dashboard would be claiming everything is fine.
   *
   * "Limited scope" is the quiet cousin of that: everything reads as healthy
   * and only the playback controls are dead, which is invisible from here
   * unless it is said outright.
   */
  const state = !integration.configured
    ? { label: "Not configured", dot: "bg-content-faint", text: "text-content-muted" }
    : !integration.connected
      ? { label: "Not authorized", dot: "bg-accent-red", text: "text-accent-red" }
      : integration.lastError
        ? { label: "Connected, failing", dot: "bg-accent-red", text: "text-accent-red" }
        : integration.needsReauthorization
          ? { label: "Limited scope", dot: "bg-accent-red-soft", text: "text-accent-red-soft" }
          : { label: "Connected", dot: "bg-accent-green", text: "text-accent-green" };

  // Spotify needs a browser round trip through Spotify's consent screen, so
  // this is a plain link rather than a fetch. The admin session authorizes it.
  const authorizeUrl = `${env.NEXT_PUBLIC_API_URL}/api/integrations/spotify/auth`;

  return (
    <article className="rounded-lg border border-line-subtle bg-surface-raised p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-content-muted" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="text-sm font-medium text-content-primary">{name}</h2>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className={cn("size-1.5 rounded-full", state.dot)} />
                <span className={cn("label-mono", state.text)}>{state.label}</span>
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-content-muted">{blurb}</p>

            <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[0.6875rem] text-content-faint">
              {integration.accountLabel && (
                <div className="flex gap-1.5">
                  <dt>account</dt>
                  <dd className="text-content-muted">{integration.accountLabel}</dd>
                </div>
              )}
              <div className="flex gap-1.5">
                <dt>last sync</dt>
                <dd className="text-content-muted">{relativeTime(integration.lastSyncedAt)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {integration.provider === "SPOTIFY" && integration.configured && (
          <Button variant={integration.connected ? "secondary" : "primary"} size="sm" asChild>
            <a href={authorizeUrl}>
              {integration.connected ? "Reconnect" : "Connect"}
              <ExternalLink />
            </a>
          </Button>
        )}
      </div>

      {integration.needsReauthorization && (
        <p className="mt-3 rounded border border-accent-red-soft/25 bg-accent-red/5 px-2.5 py-2 font-mono text-[0.6875rem] leading-relaxed text-accent-red-soft/90">
          This connection was authorized before playback control existed, and Spotify does not widen
          a grant on refresh. The homepage player can read what is playing but cannot control it.
          Reconnect to grant the missing scope.
        </p>
      )}

      {integration.lastError && (
        <p className="mt-3 rounded border border-accent-red/25 bg-accent-red/5 px-2.5 py-2 font-mono text-[0.6875rem] leading-relaxed break-words text-accent-red/90">
          {integration.lastError}
        </p>
      )}

      {!integration.configured && (
        <p className="mt-3 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
          {integration.provider === "GITHUB"
            ? "Set GITHUB_USERNAME and GITHUB_TOKEN in backend/.env."
            : "Set SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REDIRECT_URI in backend/.env."}
        </p>
      )}
    </article>
  );
}

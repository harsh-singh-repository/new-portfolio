import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";

import { SpotifyIcon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import type { SpotifyTrack } from "@/types/content";
import { cn } from "@/lib/utils";

/**
 * Spotify activity.
 *
 * Shows the live track when something is playing and the most recent one
 * otherwise — a distinction the backend resolves, so this component just
 * renders whatever it is handed. Every failure mode (unconfigured, upstream
 * down, nothing ever played) degrades to a quiet card; this section must never
 * be able to break the homepage.
 *
 * Purely presentational. `SpotifyActivityLive` supplies the polling.
 */

export type SpotifyActivityState = "loading" | "ready" | "unavailable" | "not-configured";

/** Three bars on a staggered loop. Pure CSS, silenced by reduced-motion. */
function Equalizer() {
  return (
    <span aria-hidden className="flex h-3 items-end gap-[2px]">
      {[0, 0.18, 0.36].map((delay, index) => (
        <span
          key={index}
          className="animate-equalizer w-[2px] origin-bottom rounded-full bg-accent-green"
          style={{ height: "100%", animationDelay: `${delay}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}

/** Dotted-texture tile, matching the project and avatar placeholders. */
function ArtPlaceholder() {
  return (
    <div className="relative size-11 shrink-0 overflow-hidden rounded border border-line-subtle bg-surface-inset">
      <span aria-hidden className="dotted-grid absolute inset-0 opacity-50" />
    </div>
  );
}

function AlbumArt({ src, album }: { src: string | null; album: string }) {
  if (!src) return <ArtPlaceholder />;

  return (
    <Image
      src={src}
      alt={album ? `${album} album art` : ""}
      width={44}
      height={44}
      className="size-11 shrink-0 rounded border border-line-subtle object-cover"
      // Spotify CDN images are already small and well compressed; re-encoding
      // them through the optimizer adds latency for no size win.
      unoptimized
    />
  );
}

/** Thin playback progress bar. Rendered only when both values are known. */
function ProgressBar({ progressMs, durationMs }: { progressMs: number; durationMs: number }) {
  const percent = Math.min(100, Math.max(0, (progressMs / durationMs) * 100));

  return (
    <div
      className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-line-subtle"
      role="progressbar"
      aria-label="Playback progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
    >
      <div
        className="h-full rounded-full bg-accent-green/70 transition-[width] duration-1000 ease-linear"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function Shell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-line-subtle bg-surface-raised p-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Wraps the title in a link only when the track has a public page. */
function TrackTitle({ track }: { track: SpotifyTrack }) {
  if (!track.trackUrl) {
    return <span>{track.title}</span>;
  }

  return (
    <a
      href={track.trackUrl}
      target="_blank"
      rel="noreferrer noopener"
      className="transition-colors hover:text-accent-green"
    >
      {track.title}
    </a>
  );
}

export function SpotifyActivity({
  state,
  track,
}: {
  state: SpotifyActivityState;
  track: SpotifyTrack | null;
}) {
  if (state === "loading") {
    return (
      <Shell>
        <Skeleton className="size-11 shrink-0 rounded" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      </Shell>
    );
  }

  if (state === "ready" && track) {
    const showProgress =
      track.isPlaying &&
      typeof track.progressMs === "number" &&
      typeof track.durationMs === "number" &&
      track.durationMs > 0;

    return (
      <Shell className="transition-colors hover:border-line-default">
        <AlbumArt src={track.albumArtUrl} album={track.album} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {track.isPlaying && <Equalizer />}
            <span
              className={cn(
                "label-mono",
                track.isPlaying ? "text-accent-green" : "text-content-faint",
              )}
            >
              {track.isPlaying ? "Now playing" : "Last played"}
            </span>
          </div>

          <p className="mt-1 truncate text-[0.8125rem] font-medium text-content-primary">
            <TrackTitle track={track} />
          </p>
          <p className="truncate font-mono text-[0.6875rem] text-content-muted">{track.artist}</p>

          {showProgress && (
            <ProgressBar progressMs={track.progressMs!} durationMs={track.durationMs!} />
          )}
        </div>

        {track.trackUrl ? (
          <a
            href={track.trackUrl}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`Open ${track.title} on Spotify`}
            className="shrink-0 text-content-faint transition-colors hover:text-accent-green"
          >
            <SpotifyIcon className="size-4" />
          </a>
        ) : (
          <SpotifyIcon aria-hidden className="size-4 shrink-0 text-content-faint/50" />
        )}
      </Shell>
    );
  }

  // `not-configured` covers both "no credentials" and "credentials present but
  // never authorized", which the public endpoint deliberately does not
  // distinguish. The wording has to be true of both.
  const message =
    state === "not-configured"
      ? "Not connected yet. Authorize Spotify to show listening activity here."
      : state === "ready"
        ? "No recent listening activity."
        : "Listening activity is temporarily unavailable.";

  return (
    <Shell>
      <ArtPlaceholder />
      <div className="min-w-0 flex-1">
        <span className="label-mono text-content-faint">Spotify</span>
        <p className="mt-1 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
          {message}
        </p>
      </div>
      <SpotifyIcon aria-hidden className="size-4 shrink-0 text-content-faint/50" />
    </Shell>
  );
}

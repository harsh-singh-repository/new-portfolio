"use client";

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { SpotifyIcon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { useSpotifyPlayback, useSpotifyPlayer } from "@/hooks/use-spotify";
import type { SpotifyNowPlayingResponse, SpotifyPlaybackAction } from "@/lib/api/spotify";
import { cn } from "@/lib/utils";
import type { SpotifyControlReason, SpotifyTrack } from "@/types/content";

/**
 * Spotify mini player.
 *
 * A real transport, not a read-only card: play, pause, skip and seek all go to
 * the Spotify Web API through our own backend, which holds the token. Nothing
 * here ever sees a credential — a command is a POST naming an action.
 *
 * Three things shape the implementation:
 *
 *  - The Web Playback SDK is deliberately not used. It would turn the
 *    *visitor's* browser into a playback device streaming from the connected
 *    account, which is not what a portfolio wants; the point is to show and
 *    steer the music already playing on Harsh's own device. That needs only
 *    the Web API.
 *
 *  - Progress is interpolated locally between polls. Polling often enough to
 *    animate a progress bar would be absurd, so the backend sends a position
 *    accurate as of the response and this ticks forward from there, resyncing
 *    on every poll.
 *
 *  - Controls are gated server-side and this component only reflects that.
 *    `canControl` is false for ordinary visitors by default, because the
 *    connected account is Harsh's and an open transport would let anyone pause
 *    his music. The buttons still render — the player is visibly a player —
 *    but disabled, with the reason in their tooltip.
 */

const SEEK_STEP_MS = 5_000;

/** Target of the transport group's `aria-describedby`. */
const TRANSPORT_HINT_ID = "spotify-transport-hint";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `m:ss`, with an em-dash placeholder while the duration is unknown. */
function formatTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return "–:––";

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Wall clock that advances while `active`, and is frozen otherwise.
 *
 * Starts at 0 rather than `Date.now()` so the server and client render the
 * same first frame; callers clamp the resulting offset, so the pre-first-tick
 * value reads as "no time has passed" instead of as a negative offset.
 */
function useNowTicker(active: boolean): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!active) return;

    // 500ms is enough: the progress fill carries a matching CSS transition, so
    // motion between ticks is interpolated by the compositor rather than by
    // re-rendering React several times a second.
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [active]);

  return now;
}

/**
 * Track position, advanced locally between polls.
 *
 * `baselineAt` is the query's own `dataUpdatedAt` — the moment this position
 * was written into the cache. Using it rather than a locally tracked timestamp
 * means the baseline resets for free on every poll *and* on the optimistic
 * write a seek performs, so the bar follows a command immediately and never
 * double-counts time it has already drawn.
 *
 * A zero baseline means no client fetch has landed yet; the position is then
 * shown exactly as the server render left it.
 */
function useInterpolatedProgress(
  progressMs: number | null,
  durationMs: number | null,
  isPlaying: boolean,
  baselineAt: number,
): number | null {
  const now = useNowTicker(isPlaying && progressMs !== null && baselineAt > 0);

  if (progressMs === null) return null;

  const elapsed = isPlaying && baselineAt > 0 ? Math.max(0, now - baselineAt) : 0;
  const value = progressMs + elapsed;

  return durationMs ? Math.min(value, durationMs) : value;
}

/** Three bars on a staggered loop. Pure CSS, silenced by reduced-motion. */
function Equalizer() {
  return (
    <span aria-hidden className="flex h-2.5 items-end gap-[2px]">
      {[0, 0.18, 0.36].map((delay, index) => (
        <span
          key={index}
          className="animate-equalizer w-[2px] origin-bottom rounded-full bg-spotify"
          style={{ height: "100%", animationDelay: `${delay}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}

/** Dotted-texture tile, matching the project and avatar placeholders. */
function ArtPlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative size-14 shrink-0 overflow-hidden rounded-md border border-line-subtle bg-surface-inset",
        className,
      )}
    >
      <span aria-hidden className="dotted-grid absolute inset-0 opacity-50" />
    </div>
  );
}

function AlbumArt({
  src,
  album,
  isPlaying,
}: {
  src: string | null;
  album: string;
  isPlaying: boolean;
}) {
  if (!src) return <ArtPlaceholder />;

  return (
    <Image
      src={src}
      alt={album ? `${album} album art` : ""}
      width={56}
      height={56}
      className={cn(
        "size-14 shrink-0 rounded-md border border-line-subtle object-cover",
        "transition-[border-color,filter] duration-300",
        // A paused track is dimmed a touch, which reads as "stopped" before any
        // label is read.
        isPlaying ? "border-line-default" : "saturate-[0.85]",
      )}
      // Spotify CDN images are already small and well compressed; re-encoding
      // them through the optimizer adds latency for no size win.
      unoptimized
    />
  );
}

/**
 * Seekable progress bar.
 *
 * A custom slider rather than `<input type="range">`: the track is 3px inside a
 * 20px hit area, which a native range input cannot be styled into without
 * fighting three vendor pseudo-elements. The ARIA slider role, the keyboard
 * bindings and pointer capture are therefore implemented here — pointer capture
 * being what lets a drag continue after the cursor leaves the 3px bar.
 */
function SeekBar({
  progressMs,
  durationMs,
  seekable,
  onSeek,
}: {
  progressMs: number | null;
  durationMs: number | null;
  seekable: boolean;
  onSeek: (positionMs: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [draggingMs, setDraggingMs] = useState<number | null>(null);

  const duration = durationMs && durationMs > 0 ? durationMs : 0;
  const shown = draggingMs ?? progressMs ?? 0;
  const percent = duration > 0 ? clamp((shown / duration) * 100, 0, 100) : 0;

  /** Translate a pointer x-coordinate into a track position. */
  const positionAt = useCallback(
    (clientX: number): number | null => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || duration === 0) return null;
      return clamp((clientX - rect.left) / rect.width, 0, 1) * duration;
    },
    [duration],
  );

  const interactive = seekable && duration > 0;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;

    const next = positionAt(event.clientX);
    if (next === null) return;

    // Without capture, dragging off the thin bar silently ends the gesture.
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingMs(next);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingMs === null) return;

    const next = positionAt(event.clientX);
    if (next !== null) setDraggingMs(next);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingMs === null) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    onSeek(draggingMs);
    setDraggingMs(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;

    const current = progressMs ?? 0;
    let next: number | null = null;

    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = current - SEEK_STEP_MS;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = current + SEEK_STEP_MS;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        // Short of the end: seeking to exactly the duration is a skip, which is
        // not what End on a scrubber should mean.
        next = duration - 1_000;
        break;
      default:
        return;
    }

    event.preventDefault();
    onSeek(clamp(next, 0, duration));
  };

  return (
    <div
      ref={trackRef}
      // The 20px hit area is padding, pulled back out so it does not add to the
      // row height — a 3px touch target is not a touch target.
      className={cn(
        "group/seek relative -my-2 flex w-full touch-none items-center py-2",
        interactive ? "cursor-pointer" : "cursor-default",
      )}
      role="slider"
      tabIndex={interactive ? 0 : -1}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration / 1000) || 0}
      aria-valuenow={Math.round(shown / 1000)}
      aria-valuetext={`${formatTime(shown)} of ${formatTime(duration || null)}`}
      aria-disabled={!interactive}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
    >
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-line-default">
        <div
          className={cn(
            "h-full rounded-full bg-spotify",
            // Linear and matched to the interpolation tick, so the fill glides
            // instead of stepping. Suppressed mid-drag, where the fill must
            // track the finger exactly.
            draggingMs === null && "transition-[width] duration-500 ease-linear",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Scrub handle. Hidden until the bar is hovered or focused so the
          resting state stays a hairline. */}
      {interactive && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
            "bg-spotify opacity-0 transition-opacity duration-150",
            "group-hover/seek:opacity-100 group-focus-visible/seek:opacity-100",
            draggingMs !== null && "opacity-100",
          )}
          style={{ left: `${percent}%` }}
        />
      )}
    </div>
  );
}

/** Round transport button. Sized for touch without dominating the row. */
function TransportButton({
  label,
  onClick,
  disabled,
  title,
  accent = false,
  pulsing = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  title?: string;
  /** The play/pause button, which carries the green. */
  accent?: boolean;
  /** Halo shown while audio is actually playing. */
  pulsing?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      {...(title ? { title } : {})}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full",
        "transition-[background-color,border-color,color,transform] duration-150",
        "active:scale-90 disabled:pointer-events-none disabled:opacity-40",
        accent
          ? [
              "size-9 border border-spotify/45 bg-spotify/15 text-spotify",
              "hover:border-spotify/80 hover:bg-spotify/25",
            ]
          : [
              "size-7 border border-transparent text-content-muted",
              "hover:border-line-default hover:bg-surface-overlay hover:text-content-primary",
            ],
      )}
    >
      {/* Sits behind the glyph, never over it. */}
      {pulsing && (
        <span
          aria-hidden
          className="animate-spotify-pulse absolute inset-0 rounded-full bg-spotify/40"
        />
      )}
      <span className="relative flex items-center justify-center">{children}</span>
    </button>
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
      className="transition-colors hover:text-spotify"
    >
      {track.title}
    </a>
  );
}

/** Outer card. One place for the border, padding and hover treatment. */
function Shell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      aria-label="Spotify player"
      className={cn(
        "animate-player-in rounded-xl border border-line-subtle bg-surface-raised p-3",
        "transition-[border-color,background-color] duration-200",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Why the transport is disabled, phrased for a tooltip. */
function controlTooltip(reason: SpotifyControlReason): string | undefined {
  switch (reason) {
    case "admin-only":
      return "Playback control is reserved for the site owner";
    case "needs-reauth":
      return "Reconnect Spotify to enable playback control";
    case "not-connected":
      return "Spotify is not connected";
    case "no-device":
      return "Open Spotify on a device to control playback";
    case "ok":
      return undefined;
  }
}

export function SpotifyPlayer({ initialActivity }: { initialActivity: SpotifyNowPlayingResponse }) {
  const { data, isError, dataUpdatedAt } = useSpotifyPlayer();
  const playback = useSpotifyPlayback();

  /**
   * Live state, but only when the player endpoint actually reported state.
   *
   * A response with `status` other than `ready` carries nulls throughout —
   * it is a report that the upstream call failed, not an observation that
   * nothing is playing. Treating it as authoritative is what made the player
   * paint once from the server snapshot and then collapse to "temporarily
   * unavailable" a moment later.
   *
   * Within a `ready` response the opposite holds: a null track is a real
   * observation (an ad, a podcast, a local file) and must *not* fall back to
   * the older snapshot.
   */
  const live = !isError && data?.status === "ready" ? data : null;

  /** Degraded player response, kept only for its `status`. */
  const degraded = !isError && data && data.status !== "ready" ? data : null;

  const status =
    live?.status ?? degraded?.status ?? (isError ? "unavailable" : initialActivity.status);

  // The server's now-playing snapshot survives a failing player endpoint. It
  // is older, but it is real, and showing the last known track beats showing
  // an apology.
  const track = live ? live.track : initialActivity.track;
  const active = live?.active ?? false;
  const isPlaying = live?.isPlaying ?? Boolean(!live && initialActivity.track?.isPlaying);
  const durationMs = (live ? live.durationMs : null) ?? track?.durationMs ?? null;
  const serverProgressMs =
    (live ? live.progressMs : null) ?? (live ? null : (initialActivity.track?.progressMs ?? null));

  const progressMs = useInterpolatedProgress(
    serverProgressMs,
    durationMs,
    isPlaying,
    live ? dataUpdatedAt : 0,
  );

  const canControl = live?.canControl ?? false;
  // A degraded response still knows *why* — "needs-reauth" in particular —
  // which is more useful than falling back to the generic owner-only wording.
  const controlReason: SpotifyControlReason =
    live?.controlReason ?? degraded?.controlReason ?? "admin-only";
  const allowed = live?.allowed;
  const tooltip = controlTooltip(controlReason);

  const command = (action: SpotifyPlaybackAction, positionMs?: number) => {
    playback.mutate({ action, ...(positionMs !== undefined ? { positionMs } : {}) });
  };

  // Only the first player fetch shows a skeleton, and only when the server
  // render had nothing either — otherwise the card would flash on every mount.
  if (!live && !initialActivity.track && status === "ready") {
    return (
      <Shell>
        <div className="flex items-center gap-3">
          <Skeleton className="size-14 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-2.5 w-28" />
          </div>
        </div>
      </Shell>
    );
  }

  if (!track) {
    // `not-configured` covers both "no credentials" and "credentials present
    // but never authorized", which the public endpoint deliberately does not
    // distinguish. The wording has to be true of both.
    const message =
      status === "not-configured"
        ? "Not connected yet. Authorize Spotify to show listening activity here."
        : status === "ready"
          ? "No recent listening activity."
          : "Listening activity is temporarily unavailable.";

    return (
      <Shell>
        <div className="flex items-center gap-3">
          <ArtPlaceholder />
          <div className="min-w-0 flex-1">
            <span className="label-mono text-content-faint">Spotify</span>
            <p className="mt-1.5 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
              {message}
            </p>
          </div>
          <SpotifyIcon aria-hidden className="size-4 shrink-0 text-content-faint/50" />
        </div>
      </Shell>
    );
  }

  const label = isPlaying ? "Now playing" : active ? "Paused" : "Last played";

  /**
   * Play is offered even with no active device: the backend transfers the
   * session to a known idle one. Everything else needs something to act on.
   */
  const canPlayPause = canControl && (isPlaying ? active && allowed?.pause !== false : true);
  const canSkipNext = canControl && active && allowed?.next !== false;
  const canSkipPrevious = canControl && active && allowed?.previous !== false;
  const canSeek = canControl && active && allowed?.seek !== false;

  return (
    <Shell className="hover:border-line-default hover:bg-surface-overlay/60">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* Left — artwork and metadata. `basis` lets the two halves sit side by
            side on a wide row and stack cleanly once they cannot. */}
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
          <AlbumArt src={track.albumArtUrl} album={track.album} isPlaying={isPlaying} />

          <div className="min-w-0 flex-1">
            <div
              className="flex items-center gap-1.5"
              // The device is useful but not worth a line of its own in a
              // player this compact.
              {...(live?.device ? { title: `Playing on ${live.device.name}` } : {})}
            >
              {isPlaying && <Equalizer />}
              <span className={cn("label-mono", isPlaying ? "text-spotify" : "text-content-faint")}>
                {label}
              </span>
            </div>

            <p className="mt-1.5 truncate text-[0.8125rem] leading-snug font-medium text-content-primary">
              <TrackTitle track={track} />
            </p>
            <p className="truncate font-mono text-[0.6875rem] text-content-muted">{track.artist}</p>
          </div>

          {/* Mobile placement for the Spotify mark: on a stacked layout the
              right-hand column is the controls, so the link belongs here. */}
          <SpotifyLink track={track} className="sm:hidden" />
        </div>

        {/* Centre — transport and scrubber. */}
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          {/*
            The reason lives on the group, not on each button. A disabled
            button receives no pointer events in any browser, so a `title` on
            one would never render a tooltip — hovering the enclosing group is
            the only way the explanation is reachable by mouse, and
            `aria-describedby` is how it reaches everyone else.
          */}
          <div
            className="flex shrink-0 items-center gap-1"
            {...(tooltip ? { title: tooltip, "aria-describedby": TRANSPORT_HINT_ID } : {})}
          >
            <TransportButton
              label="Previous track"
              onClick={() => command("previous")}
              disabled={!canSkipPrevious}
            >
              <SkipBack className="size-3.5 fill-current" />
            </TransportButton>

            <TransportButton
              label={isPlaying ? "Pause" : "Play"}
              onClick={() => command(isPlaying ? "pause" : "play")}
              disabled={!canPlayPause}
              accent
              pulsing={isPlaying}
            >
              {isPlaying ? (
                <Pause className="size-3.5 fill-current" />
              ) : (
                // Nudged right so the triangle looks centred in the circle.
                <Play className="size-3.5 translate-x-[1px] fill-current" />
              )}
            </TransportButton>

            <TransportButton
              label="Next track"
              onClick={() => command("next")}
              disabled={!canSkipNext}
            >
              <SkipForward className="size-3.5 fill-current" />
            </TransportButton>
          </div>

          <div className="min-w-0 flex-1">
            <SeekBar
              progressMs={progressMs}
              durationMs={durationMs}
              seekable={canSeek}
              onSeek={(positionMs) => command("seek", positionMs)}
            />
            <div className="mt-1.5 flex items-center justify-between font-mono text-[0.625rem] tabular-nums text-content-faint">
              <span>{formatTime(progressMs)}</span>
              <span>{formatTime(durationMs)}</span>
            </div>
          </div>

          <SpotifyLink track={track} className="hidden sm:inline-flex" />
        </div>
      </div>

      {/* Referenced by the transport group. Disabled buttons announce as
          disabled but never say why; this is the why. */}
      {tooltip && (
        <span id={TRANSPORT_HINT_ID} className="sr-only">
          {tooltip}
        </span>
      )}

      {/* Command failures are worth one quiet line — "not Premium" and "no
          device" are the common ones and neither is obvious from the UI. */}
      {playback.isError && (
        <p
          role="status"
          className="mt-2.5 border-t border-line-subtle pt-2.5 font-mono text-[0.625rem] leading-relaxed text-accent-red-soft"
        >
          {playback.error.message}
        </p>
      )}
    </Shell>
  );
}

/** Spotify mark, linking to the track when it has a public page. */
function SpotifyLink({ track, className }: { track: SpotifyTrack; className?: string }) {
  if (!track.trackUrl) {
    return (
      <SpotifyIcon aria-hidden className={cn("size-4 shrink-0 text-content-faint/50", className)} />
    );
  }

  return (
    <a
      href={track.trackUrl}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`Open ${track.title} in Spotify`}
      title="Open in Spotify"
      className={cn(
        "inline-flex shrink-0 items-center text-content-faint transition-colors hover:text-spotify",
        className,
      )}
    >
      <SpotifyIcon className="size-4" />
    </a>
  );
}

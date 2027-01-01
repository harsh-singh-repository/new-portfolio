import type {
  SpotifyDeviceObject,
  SpotifyDisallows,
  SpotifyImage,
  SpotifyTrackObject,
} from "@/api/integrations/spotify/spotify.types";

/**
 * Spotify's wire format to the DTO the frontend renders.
 *
 * Keep in step with `SpotifyTrack` in `frontend/src/types/content.ts`.
 */
export interface SpotifyTrackDto {
  title: string;
  artist: string;
  album: string;
  albumArtUrl: string | null;
  trackUrl: string | null;
  isPlaying: boolean;
  progressMs?: number;
  durationMs?: number;
  playedAt?: string;
}

/** The device playback is attached to, as the player renders it. */
export interface SpotifyDeviceDto {
  /** Needed to target commands at this device explicitly. */
  id: string | null;
  name: string;
  /** "Computer", "Smartphone", "Speaker", … */
  type: string;
  isActive: boolean;
  /** True when Spotify forbids API control of this device at all. */
  isRestricted: boolean;
  volumePercent: number | null;
}

/**
 * Which transport actions Spotify currently permits.
 *
 * Inverted from Spotify's `disallows`, which only lists what is *forbidden* —
 * a positive shape is what the UI actually needs to disable a button.
 */
export interface SpotifyAllowedActionsDto {
  pause: boolean;
  resume: boolean;
  next: boolean;
  previous: boolean;
  seek: boolean;
}

export function toSpotifyDeviceDto(
  device: SpotifyDeviceObject | null | undefined,
): SpotifyDeviceDto | null {
  if (!device) return null;

  return {
    id: device.id ?? null,
    name: device.name ?? "Unknown device",
    type: device.type ?? "Unknown",
    isActive: device.is_active ?? false,
    isRestricted: device.is_restricted ?? false,
    volumePercent: typeof device.volume_percent === "number" ? device.volume_percent : null,
  };
}

/**
 * Spotify omits a `disallows` key when the action is allowed, so absence is
 * permission and only an explicit `true` is a refusal.
 */
export function toAllowedActionsDto(
  disallows: SpotifyDisallows | null | undefined,
): SpotifyAllowedActionsDto {
  return {
    pause: disallows?.pausing !== true,
    resume: disallows?.resuming !== true,
    next: disallows?.skipping_next !== true,
    previous: disallows?.skipping_prev !== true,
    seek: disallows?.seeking !== true,
  };
}

/** Spotify's repeat modes, with anything unrecognised collapsed to "off". */
export function toRepeatMode(value: string | undefined): "off" | "track" | "context" {
  return value === "track" || value === "context" ? value : "off";
}

/**
 * Pick the smallest artwork that still covers the rendered size.
 *
 * Spotify returns images largest-first and in practice offers 640/300/64, so
 * taking `[0]` would download a 640px image for a thumbnail. The rule is
 * *smallest that is large enough* rather than *nearest to the target*: the
 * player renders the art at 56px, which is 112 device pixels at 2x and 168 at
 * 3x, and nearest-match would choose the 64px image — closer to 160 in
 * absolute terms than 300 is, and visibly soft once upscaled past its own
 * resolution. Downscaling a larger image costs bandwidth; upscaling a smaller
 * one cannot be undone.
 *
 * When nothing reaches the target, the largest available is the best there is.
 */
function pickAlbumArt(images: SpotifyImage[] | undefined): string | null {
  if (!images?.length) return null;

  const TARGET = 168;

  let smallestSufficient: SpotifyImage | null = null;
  let largest: SpotifyImage = images[0]!;

  for (const image of images) {
    // An image with no declared width is assumed adequate rather than
    // discarded — it is still more likely to be right than nothing.
    const width = image.width ?? TARGET;

    if (width >= TARGET && (!smallestSufficient || width < (smallestSufficient.width ?? TARGET))) {
      smallestSufficient = image;
    }

    if (width > (largest.width ?? 0)) {
      largest = image;
    }
  }

  return (smallestSufficient ?? largest).url;
}

/**
 * Build the DTO, tolerating every field Spotify may omit.
 *
 * Podcast episodes, local files and private tracks all arrive incomplete;
 * returning null here lets the caller fall back rather than render blanks.
 */
export function toSpotifyTrackDto(
  track: SpotifyTrackObject | null | undefined,
  context: { isPlaying: boolean; progressMs?: number | null; playedAt?: string },
): SpotifyTrackDto | null {
  if (!track?.name) return null;

  const artist =
    track.artists
      ?.map((entry) => entry.name)
      .filter(Boolean)
      .join(", ") || "Unknown artist";

  return {
    title: track.name,
    artist,
    album: track.album?.name ?? "",
    albumArtUrl: pickAlbumArt(track.album?.images),
    trackUrl: track.external_urls?.spotify ?? null,
    isPlaying: context.isPlaying,
    ...(typeof context.progressMs === "number" ? { progressMs: context.progressMs } : {}),
    ...(typeof track.duration_ms === "number" ? { durationMs: track.duration_ms } : {}),
    ...(context.playedAt ? { playedAt: context.playedAt } : {}),
  };
}

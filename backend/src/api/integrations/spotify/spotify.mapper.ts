import type { SpotifyImage, SpotifyTrackObject } from "@/api/integrations/spotify/spotify.types";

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

/**
 * Pick artwork near the size actually rendered (44px at 2x).
 *
 * Spotify returns images largest-first; taking `[0]` would download a 640px
 * image for a thumbnail.
 */
function pickAlbumArt(images: SpotifyImage[] | undefined): string | null {
  if (!images?.length) return null;

  const TARGET = 160;
  let best = images[0]!;
  let bestDelta = Math.abs((best.width ?? TARGET) - TARGET);

  for (const image of images) {
    const delta = Math.abs((image.width ?? TARGET) - TARGET);
    if (delta < bestDelta) {
      best = image;
      bestDelta = delta;
    }
  }

  return best.url;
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

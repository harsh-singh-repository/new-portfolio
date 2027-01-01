"use client";

import { SpotifyActivity, type SpotifyActivityState } from "@/components/home/spotify-activity";
import { useSpotifyNowPlaying } from "@/hooks/use-spotify";
import type { SpotifyNowPlayingResponse } from "@/lib/api/spotify";

/**
 * Polling wrapper around the Spotify card.
 *
 * The client boundary stops here: the presentational card stays a Server
 * Component, and only this thin shell ships the query client code.
 *
 * `initialData` comes from the server render, so the card paints with real
 * content on first load instead of flashing a skeleton.
 */
export function SpotifyActivityLive({ initialData }: { initialData: SpotifyNowPlayingResponse }) {
  const { data, isPending, isError } = useSpotifyNowPlaying(initialData);

  const state: SpotifyActivityState = isPending
    ? "loading"
    : isError || !data
      ? // A failed request is transient, not a configuration problem — say so.
        "unavailable"
      : data.status;

  return <SpotifyActivity state={state} track={data?.track ?? null} />;
}

"use client";

import { useQuery } from "@tanstack/react-query";

import {
  fetchNowPlaying,
  fetchRecentlyPlayed,
  type SpotifyNowPlayingResponse,
  type SpotifyRecentResponse,
} from "@/lib/api/spotify";
import { queryKeys } from "@/lib/query-keys";

/**
 * Polling cadence.
 *
 * 30s is a deliberate compromise: fast enough that the widget feels live,
 * slow enough that an open tab is not hammering the API. The backend caches
 * for 20s anyway, so polling faster would mostly return identical bytes.
 */
const NOW_PLAYING_POLL_MS = 30_000;

export function useSpotifyNowPlaying(initialData?: SpotifyNowPlayingResponse) {
  return useQuery({
    queryKey: queryKeys.spotify.nowPlaying(),
    queryFn: fetchNowPlaying,
    ...(initialData ? { initialData } : {}),
    staleTime: 20_000,

    // Only poll a visible tab. A background tab polling every 30s burns the
    // upstream quota for a widget nobody is looking at.
    refetchInterval: (query) =>
      query.state.data?.status === "not-configured" ? false : NOW_PLAYING_POLL_MS,
    refetchIntervalInBackground: false,

    // Unlike the global default, refetching on focus is right here: returning
    // to the tab should show what is playing now, not what played earlier.
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useSpotifyRecentlyPlayed(limit = 5, enabled = true) {
  return useQuery<SpotifyRecentResponse>({
    queryKey: [...queryKeys.spotify.recentlyPlayed(), limit],
    queryFn: () => fetchRecentlyPlayed(limit),
    enabled,
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

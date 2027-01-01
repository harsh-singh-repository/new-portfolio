"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fetchNowPlaying,
  fetchPlayer,
  fetchRecentlyPlayed,
  sendPlaybackCommand,
  type SpotifyNowPlayingResponse,
  type SpotifyPlaybackCommand,
  type SpotifyPlayerResponse,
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

/**
 * Player polling cadence.
 *
 * Faster than the activity widget because this one is a transport control: a
 * pause pressed on a phone should be reflected in the buttons, not just
 * eventually in the text. The progress bar does not depend on this — the
 * component interpolates locally between polls — so these intervals only bound
 * how long a *state* change takes to appear. Idle polling is deliberately much
 * slower: a paused player has nothing to say.
 */
const PLAYER_POLL_PLAYING_MS = 10_000;
const PLAYER_POLL_IDLE_MS = 30_000;

/**
 * Spotify reaches consistency a beat after a command is accepted.
 *
 * Refetching the instant `next` returns frequently reports the *previous*
 * track, which would then overwrite the optimistic state with something stale.
 * A second refetch shortly after settles it.
 */
const SETTLE_DELAY_MS = 700;

export function useSpotifyPlayer(enabled = true) {
  return useQuery<SpotifyPlayerResponse>({
    queryKey: queryKeys.spotify.player(),
    queryFn: fetchPlayer,
    enabled,
    staleTime: 5_000,

    refetchInterval: (query) => {
      const data = query.state.data;
      // Nothing is going to change until the integration is connected.
      if (data?.status === "not-configured") return false;
      return data?.isPlaying ? PLAYER_POLL_PLAYING_MS : PLAYER_POLL_IDLE_MS;
    },
    // A background tab polling a player nobody can see is pure waste.
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

/**
 * Apply a command to the cached state as if it had already succeeded.
 *
 * Without this the play button waits a full round trip before it changes
 * shape, which reads as a dropped press. `onError` rolls this back, so a
 * refusal — no device, not Premium — still ends up showing the truth.
 */
function optimistic(
  previous: SpotifyPlayerResponse,
  command: SpotifyPlaybackCommand,
): SpotifyPlayerResponse {
  switch (command.action) {
    case "play":
      return { ...previous, isPlaying: true };
    case "pause":
      return { ...previous, isPlaying: false };
    case "seek":
      return { ...previous, progressMs: command.positionMs ?? previous.progressMs };
    case "next":
    case "previous":
      // The incoming track is unknown until the refetch lands. Resetting the
      // position is the honest half of that: whatever plays next starts at
      // zero, so the bar does not sit at the old track's offset.
      return { ...previous, progressMs: 0, isPlaying: true };
  }
}

/**
 * Transport commands against the connected account.
 *
 * Every command is a POST to our own API; the Spotify token never leaves the
 * server. A 401 here means the visitor is not permitted to control playback,
 * which the player surfaces as a message rather than a retry.
 */
export function useSpotifyPlayback() {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.spotify.player();

  return useMutation({
    mutationFn: sendPlaybackCommand,

    onMutate: async (command) => {
      // An in-flight poll would land after the optimistic write and undo it.
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<SpotifyPlayerResponse>(queryKey);
      if (previous) {
        queryClient.setQueryData<SpotifyPlayerResponse>(queryKey, optimistic(previous, command));
      }

      return { previous };
    },

    onError: (_error, _command, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      // Second pass for the cases Spotify has not caught up with yet.
      setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey });
      }, SETTLE_DELAY_MS);
    },

    // A failed command is a statement about the device or the account, not a
    // flaky network — retrying would just skip two tracks instead of one.
    retry: false,
  });
}

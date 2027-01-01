/**
 * Shapes of the Spotify Web API responses we consume.
 *
 * Only the fields actually read are declared. Everything is treated as
 * optional where the API does not guarantee it — a podcast episode, a local
 * file or a private track can all arrive with missing artists or images, and
 * assuming otherwise is how this widget would crash the homepage.
 */

export interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyArtist {
  name: string;
}

export interface SpotifyAlbum {
  name?: string;
  images?: SpotifyImage[];
}

export interface SpotifyTrackObject {
  name?: string;
  artists?: SpotifyArtist[];
  album?: SpotifyAlbum;
  duration_ms?: number;
  external_urls?: { spotify?: string };
  /** "track" for music, "episode" for podcasts. */
  type?: string;
}

export interface SpotifyCurrentlyPlaying {
  is_playing?: boolean;
  progress_ms?: number | null;
  /** Null when the player is on an ad or an unsupported item type. */
  item?: SpotifyTrackObject | null;
  currently_playing_type?: string;
}

export interface SpotifyRecentlyPlayedItem {
  track?: SpotifyTrackObject;
  played_at?: string;
}

export interface SpotifyRecentlyPlayed {
  items?: SpotifyRecentlyPlayedItem[];
}

export interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  /** Absent on refresh — Spotify only returns it when it rotates. */
  refresh_token?: string;
  scope?: string;
}

export interface SpotifyUserProfile {
  display_name?: string | null;
  id?: string;
}

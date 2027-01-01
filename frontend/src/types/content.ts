/**
 * Content contracts.
 *
 * These match the DTOs the backend returns from its per-feature mapper modules
 * under `backend/src/api`, and are the shape every UI component is written
 * against. They are currently rendered from the clearly-marked placeholders in
 * `src/data/placeholder-content.ts`; Phase 5 swaps the source to the API
 * without touching a single component.
 *
 * Keep this file and the backend mappers in step — they are two halves of one
 * contract.
 */

export type AvailabilityStatus = "AVAILABLE" | "OPEN_TO_OFFERS" | "UNAVAILABLE";

export interface Profile {
  name: string;
  role: string;
  bio: string;
  /** Longer personal introduction shown under the hero headline. */
  intro: string;
  location: string;
  email: string;
  availability: AvailabilityStatus;
  /** Short label rendered next to the availability dot. */
  availabilityLabel: string;
  avatarUrl: string | null;
  resumeUrl: string | null;
  /** External scheduling link ("Book a call"). */
  bookingUrl: string | null;
}

export type SocialPlatform = "GITHUB" | "LINKEDIN" | "X" | "INSTAGRAM" | "YOUTUBE" | "EMAIL";

export interface SocialLink {
  platform: SocialPlatform;
  label: string;
  url: string | null;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  description: string;
  coverImageUrl: string | null;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  /** Display order within the featured list. */
  position: number;
  /** ISO timestamp, or null while unpublished. */
  publishedAt: string | null;
}

export type ComponentCategory =
  | "BUTTONS"
  | "CARDS"
  | "INPUTS"
  | "NAVIGATION"
  | "DIALOGS"
  | "TABLES"
  | "LAYOUT"
  | "ANIMATIONS"
  | "OTHER";

export interface ComponentSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ComponentCategory;
  /** Key into the frontend registry allowlist. Never executed as code. */
  registryRef: string;
  dependencies: string[];
  featured: boolean;
  /** Display order within the category. */
  position: number;
}

export interface BlogTag {
  slug: string;
  name: string;
}

export interface BlogPostSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  publishedAt: string | null;
  readingMinutes: number;
  tags: BlogTag[];
  featured: boolean;
}

/** One day in the GitHub contribution calendar. */
export interface ContributionDay {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  count: number;
  /** GitHub's own 0–4 intensity bucket. */
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GithubContributions {
  totalContributions: number;
  /** Weeks, oldest first; each holds up to 7 days starting Sunday. */
  weeks: Array<{ days: ContributionDay[] }>;
}

export interface GithubProfile {
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  /** Summed across public repositories; GitHub has no endpoint for it. */
  totalStars: number;
}

export interface GithubRepository {
  id: number;
  name: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  topics: string[];
  pushedAt: string | null;
}

export interface SpotifyTrack {
  title: string;
  artist: string;
  album: string;
  albumArtUrl: string | null;
  /** Null for local files and some private tracks, which have no public page. */
  trackUrl: string | null;
  /** False when this is the most recently played rather than live playback. */
  isPlaying: boolean;
  /** Present only while a track is actually playing. */
  progressMs?: number;
  durationMs?: number;
  playedAt?: string;
}

/** The Spotify device playback is attached to. */
export interface SpotifyDevice {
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
 * Transport actions Spotify currently permits.
 *
 * Already inverted from Spotify's `disallows` by the backend, so each field
 * reads as "this button works" rather than "this button is forbidden".
 */
export interface SpotifyAllowedActions {
  pause: boolean;
  resume: boolean;
  next: boolean;
  previous: boolean;
  seek: boolean;
}

/** Why the mini player's transport is, or is not, usable by this visitor. */
export type SpotifyControlReason =
  | "ok"
  | "not-connected"
  /** Connected, but the stored grant predates the playback-control scope. */
  | "needs-reauth"
  /** Controls exist but are restricted to the site owner. */
  | "admin-only"
  /** Allowed, but no Spotify device has an open session to command. */
  | "no-device";

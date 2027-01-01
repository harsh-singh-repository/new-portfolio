import { describe, expect, it } from "vitest";

import { hasControlScope } from "@/api/integrations/spotify/spotify.client";
import {
  toAllowedActionsDto,
  toRepeatMode,
  toSpotifyDeviceDto,
  toSpotifyTrackDto,
} from "@/api/integrations/spotify/spotify.mapper";

describe("toAllowedActionsDto", () => {
  /**
   * The inversion is the whole point of this function and the easiest thing in
   * the feature to get backwards. Spotify sends what is *forbidden*; the UI
   * needs what is *permitted*, and a silent flip here would disable every
   * transport button on a perfectly controllable device.
   */
  it("treats an absent disallows payload as everything permitted", () => {
    expect(toAllowedActionsDto(undefined)).toEqual({
      pause: true,
      resume: true,
      next: true,
      previous: true,
      seek: true,
    });
  });

  it("treats an empty disallows object as everything permitted", () => {
    // Spotify omits a key when the action is allowed, so `{}` means "all fine"
    // rather than "nothing known".
    expect(toAllowedActionsDto({})).toEqual({
      pause: true,
      resume: true,
      next: true,
      previous: true,
      seek: true,
    });
  });

  it("forbids only the actions explicitly marked true", () => {
    expect(toAllowedActionsDto({ skipping_prev: true, seeking: true })).toEqual({
      pause: true,
      resume: true,
      next: true,
      previous: false,
      seek: false,
    });
  });

  it("does not treat an explicit false as a refusal", () => {
    // `pausing: false` is Spotify saying pausing is fine. Reading any present
    // key as a refusal would disable the button.
    expect(toAllowedActionsDto({ pausing: false }).pause).toBe(true);
  });
});

describe("toRepeatMode", () => {
  it("passes through the modes Spotify documents", () => {
    expect(toRepeatMode("track")).toBe("track");
    expect(toRepeatMode("context")).toBe("context");
    expect(toRepeatMode("off")).toBe("off");
  });

  it("collapses anything unrecognised to off", () => {
    expect(toRepeatMode(undefined)).toBe("off");
    expect(toRepeatMode("something-new")).toBe("off");
  });
});

describe("toSpotifyDeviceDto", () => {
  it("returns null when there is no device", () => {
    expect(toSpotifyDeviceDto(null)).toBeNull();
    expect(toSpotifyDeviceDto(undefined)).toBeNull();
  });

  it("fills in every field Spotify may omit", () => {
    expect(toSpotifyDeviceDto({})).toEqual({
      id: null,
      name: "Unknown device",
      type: "Unknown",
      isActive: false,
      isRestricted: false,
      volumePercent: null,
    });
  });

  it("keeps a zero volume rather than treating it as absent", () => {
    // `?? null` would be right here but `|| null` would not: a muted device
    // reports 0, and losing that would render the volume as unknown.
    expect(toSpotifyDeviceDto({ volume_percent: 0 })?.volumePercent).toBe(0);
  });

  it("maps a fully populated device", () => {
    expect(
      toSpotifyDeviceDto({
        id: "abc123",
        name: "Studio Speaker",
        type: "Speaker",
        is_active: true,
        is_restricted: false,
        volume_percent: 70,
      }),
    ).toEqual({
      id: "abc123",
      name: "Studio Speaker",
      type: "Speaker",
      isActive: true,
      isRestricted: false,
      volumePercent: 70,
    });
  });
});

describe("hasControlScope", () => {
  it("accepts a grant carrying the modify scope", () => {
    expect(
      hasControlScope([
        "user-read-currently-playing",
        "user-read-playback-state",
        "user-modify-playback-state",
      ]),
    ).toBe(true);
  });

  /**
   * The pre-existing grant. Spotify does not widen a grant when a refresh
   * token is exchanged, so a connection made before the player gained controls
   * keeps every read scope and none of the write one — which has to be
   * detected, not discovered through a 403 on the first button press.
   */
  it("rejects a read-only grant from before the player existed", () => {
    expect(hasControlScope(["user-read-currently-playing", "user-read-recently-played"])).toBe(
      false,
    );
  });

  it("rejects an empty grant", () => {
    expect(hasControlScope([])).toBe(false);
  });
});

describe("toSpotifyTrackDto", () => {
  it("returns null for a track with no name", () => {
    // Local files and some private tracks arrive this way; rendering blanks is
    // worse than falling back.
    expect(toSpotifyTrackDto({}, { isPlaying: true })).toBeNull();
    expect(toSpotifyTrackDto(null, { isPlaying: true })).toBeNull();
  });

  it("keeps a zero progress rather than dropping the field", () => {
    // A track at the very start reports 0, which must survive into the DTO or
    // the player shows an unknown position for the first second of every song.
    const dto = toSpotifyTrackDto({ name: "Opening" }, { isPlaying: true, progressMs: 0 });
    expect(dto?.progressMs).toBe(0);
  });

  it("omits progress entirely when Spotify reports none", () => {
    const dto = toSpotifyTrackDto({ name: "Opening" }, { isPlaying: false, progressMs: null });
    expect(dto).not.toHaveProperty("progressMs");
  });

  it("joins multiple artists and falls back when there are none", () => {
    expect(
      toSpotifyTrackDto(
        { name: "Collab", artists: [{ name: "One" }, { name: "Two" }] },
        { isPlaying: true },
      )?.artist,
    ).toBe("One, Two");

    expect(toSpotifyTrackDto({ name: "Orphan" }, { isPlaying: true })?.artist).toBe(
      "Unknown artist",
    );
  });

  /** The three sizes Spotify actually returns for album art. */
  function withImages(images: Array<{ url: string; width: number }>) {
    return toSpotifyTrackDto(
      {
        name: "Art",
        album: {
          name: "Album",
          images: images.map((image) => ({ ...image, height: image.width })),
        },
      },
      { isPlaying: true },
    );
  }

  it("picks the smallest artwork that still covers the rendered size", () => {
    // Not `small.jpg`, even though 64 is nearer to the target in absolute
    // terms: it would be upscaled on any retina display. Not `large.jpg`
    // either, which is 640px for a 56px tile.
    expect(
      withImages([
        { url: "large.jpg", width: 640 },
        { url: "medium.jpg", width: 300 },
        { url: "small.jpg", width: 64 },
      ])?.albumArtUrl,
    ).toBe("medium.jpg");
  });

  it("falls back to the largest when nothing reaches the target", () => {
    expect(
      withImages([
        { url: "small.jpg", width: 64 },
        { url: "tiny.jpg", width: 32 },
      ])?.albumArtUrl,
    ).toBe("small.jpg");
  });

  it("returns null when the album carries no artwork", () => {
    expect(withImages([])?.albumArtUrl).toBeNull();
  });
});

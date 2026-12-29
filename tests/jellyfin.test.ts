import { describe, expect, it } from "vitest";
import { computeEpgProgress, mapJellyfinItem, ticksToMinutes } from "../src/core/api/jellyfin";
import { buildMediaBrowserHeader } from "../src/core/api/client";

describe("jellyfin mappers and helpers", () => {
  it("converts Jellyfin runtime ticks to minutes", () => {
    expect(ticksToMinutes(120 * 60 * 10_000_000)).toBe(120);
    expect(ticksToMinutes(0)).toBe(0);
    expect(ticksToMinutes(undefined)).toBe(0);
  });

  it("computes clamped EPG broadcast progress", () => {
    const start = "2026-01-01T10:00:00.000Z";
    const end = "2026-01-01T11:00:00.000Z";
    expect(computeEpgProgress(start, end, Date.parse("2026-01-01T10:30:00.000Z"))).toBeCloseTo(0.5);
    expect(computeEpgProgress(start, end, Date.parse("2026-01-01T09:00:00.000Z"))).toBe(0);
    expect(computeEpgProgress(start, end, Date.parse("2026-01-01T12:00:00.000Z"))).toBe(1);
  });

  it("maps a raw Jellyfin movie item cleanly", () => {
    const mapped = mapJellyfinItem({
      Id: "abc123",
      Name: "Interstellar",
      Type: "Movie",
      ProductionYear: 2014,
      Genres: ["Sci-Fi", "Drama"],
      CommunityRating: 8.74,
      RunTimeTicks: 100 * 60 * 10_000_000,
      UserData: { PlaybackPositionTicks: 25 * 60 * 10_000_000, IsFavorite: true },
      ImageTags: { Primary: "tag1" },
      BackdropImageTags: ["bd1"],
      MediaSources: [
        {
          Id: "src1",
          Name: "Main",
          MediaStreams: [{ Index: 0, Type: "Video", Width: 3840, VideoRangeType: "HDR10" }]
        }
      ]
    });

    expect(mapped.id).toBe("abc123");
    expect(mapped.communityRating).toBe(8.7);
    expect(mapped.progressRatio).toBeCloseTo(0.25);
    expect(mapped.isFavorite).toBe(true);
    expect(mapped.qualityTag).toBe("4K HDR10");
    expect(mapped.posterUrl).toContain("/jf/Items/abc123/Images/Primary");
    expect(mapped.posterUrl).toContain("format=webp");
  });

  it("formats MediaBrowser authorization header with optional token", () => {
    const anon = buildMediaBrowserHeader();
    expect(anon).toContain('Client="Cooper"');
    expect(anon).not.toContain("Token=");

    const authed = buildMediaBrowserHeader("secret-token");
    expect(authed).toContain('Token="secret-token"');
  });
});

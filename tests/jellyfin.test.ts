import { describe, expect, it } from "vitest";
import {
  buildBrowserDeviceProfile,
  buildSearchUrls,
  computeEpgProgress,
  groupDuplicateChannels,
  mapCastSession,
  mapJellyfinItem,
  mapLiveChannel,
  ticksToMinutes
} from "../src/core/api/jellyfin";
import { buildMediaBrowserHeader } from "../src/core/api/client";
import { loadConfig } from "../src/core/config";
import { parseMediaSource, sortMediaSources } from "../src/core/mediaSources";
import { buildHlsConfig, formatHlsErrorMessage } from "../src/features/player/hlsConfig";
import {
  formatSeekStatus,
  resolveDisplayTime,
  shouldIgnoreTimeUpdate
} from "../src/features/player/seekState";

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

  it("maps live channels with favorites/tags and groups duplicate signals", () => {
    const ch1 = mapLiveChannel({
      Id: "c1",
      Name: "La 1",
      ChannelNumber: "1",
      Tags: ["Generalistas"],
      UserData: { IsFavorite: false }
    });
    const ch2 = mapLiveChannel({
      Id: "c2",
      Name: "La 1",
      ChannelNumber: "2",
      Tags: ["Generalistas"],
      UserData: { IsFavorite: true },
      CurrentProgram: { Id: "p1", Name: "Telediario" }
    });

    expect(ch2.isFavorite).toBe(true);
    expect(ch2.tags).toEqual(["Generalistas"]);

    const grouped = groupDuplicateChannels([ch1, ch2]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].id).toBe("c2");
    expect(grouped[0].isFavorite).toBe(true);
    expect(grouped[0].alternatives).toHaveLength(2);
  });

  it("distinguishes local library files from verbose external streams and prioritizes local", () => {
    const remote = {
      id: "ext-1",
      name: "[RD ⚡] Torrentio 2160p 🎥 BluRay REMUX 🎞️ HEVC 📺 DV | HDR10 🎧 TrueHD | Atmos 🔊 7.1 📦 59.6 GB (76.7 Mbps) 🌐 English | Spanish",
      isRemote: true,
      protocol: "Http",
      streams: []
    };
    const local = {
      id: "loc-1",
      name: "Movie 2026 1080p WEB-DL DDP5 1 Atmos H 264-GROUP",
      isRemote: false,
      protocol: "File",
      bitrate: 9_000_000,
      streams: []
    };

    const parsedRemote = parseMediaSource(remote);
    expect(parsedRemote.origin).toBe("remote");
    expect(parsedRemote.cached).toBe(true);
    expect(parsedRemote.provider).toBe("Torrentio");
    expect(parsedRemote.resolution).toBe("4K");
    expect(parsedRemote.hdr).toEqual(["DV", "HDR10"]);
    expect(parsedRemote.sizeLabel).toBe("59.6 GB");
    expect(parsedRemote.languages).toContain("Español");
    expect(parsedRemote.languages).toContain("English");

    const sorted = sortMediaSources([remote, local]);
    expect(sorted[0].source.id).toBe("loc-1");
    expect(sorted[0].origin).toBe("local");
    expect(sorted[1].source.id).toBe("ext-1");
  });

  it("maps controllable Jellyfin remote cast sessions cleanly", () => {
    expect(mapCastSession({ Id: "s1", SupportsRemoteControl: false })).toBeNull();
    const mapped = mapCastSession({
      Id: "s2",
      DeviceId: "tv-1",
      DeviceName: "Living Room TV",
      Client: "Jellyfin Android TV",
      UserName: "viewer",
      SupportsRemoteControl: true,
      NowPlayingItem: { Name: "Pilot", SeriesName: "Twin Peaks" },
      PlayState: { IsPaused: true }
    });
    expect(mapped).toEqual({
      id: "s2",
      deviceId: "tv-1",
      deviceName: "Living Room TV",
      client: "Jellyfin Android TV",
      userName: "viewer",
      nowPlayingTitle: "Twin Peaks · Pilot",
      isPaused: true
    });
  });

  it("queries Movie and Series search endpoints separately without MediaSources", () => {
    const { moviesUrl, seriesUrl } = buildSearchUrls("u1", "twin peaks");
    expect(moviesUrl).toContain("IncludeItemTypes=Movie");
    expect(moviesUrl).not.toContain("Series");
    expect(moviesUrl).not.toContain("MediaSources");
    expect(seriesUrl).toContain("IncludeItemTypes=Series");
    expect(seriesUrl).not.toContain("Movie");
    expect(seriesUrl).not.toContain("MediaSources");
  });

  it("loads default runtime branding config cleanly including empty faviconUrl", () => {
    const cfg = loadConfig();
    expect(cfg.brandName).toBe("cooper");
    expect(cfg.logoUrl).toBe("");
    expect(cfg.loaderUrl).toBe("");
    expect(cfg.faviconUrl).toBe("");
  });

  it("tunes HLS config and device profile differently for Live TV vs VOD", () => {
    const liveCfg = buildHlsConfig(true, 120);
    expect(liveCfg.lowLatencyMode).toBe(false);
    expect(liveCfg.startPosition).toBe(-1);
    expect(liveCfg.liveSyncDurationCount).toBe(3);
    expect(liveCfg.manifestLoadingTimeOut).toBeGreaterThanOrEqual(20_000);
    expect(liveCfg.fragLoadingMaxRetry).toBeGreaterThanOrEqual(5);

    const vodCfg = buildHlsConfig(false, 120);
    expect(vodCfg.startPosition).toBe(120);
    expect(vodCfg.liveSyncDurationCount).toBeUndefined();

    expect(buildBrowserDeviceProfile(true).TranscodingProfiles[0].MinSegments).toBe("2");
    expect(buildBrowserDeviceProfile(false).TranscodingProfiles[0].MinSegments).toBe("1");
  });

  it("formats actionable HLS error messages for timeouts, HTTP codes, and media errors", () => {
    expect(formatHlsErrorMessage({ response: { code: 404 } }, true)).toContain("404");
    expect(formatHlsErrorMessage({ response: { code: 503 } }, true)).toContain("503");
    expect(formatHlsErrorMessage({ details: "manifestLoadTimeOut" }, true)).toContain("timeout");
    expect(formatHlsErrorMessage({ type: "networkError" }, true)).toContain("directo");
    expect(formatHlsErrorMessage({ type: "mediaError" }, false)).toContain("decodificación");
  });

  it("keeps optimistic scrubber position and formats seek/buffering status", () => {
    expect(resolveDisplayTime(12, 300, 150)).toBe(300);
    expect(resolveDisplayTime(12, null, 150)).toBe(150);
    expect(resolveDisplayTime(12, null, null)).toBe(12);

    expect(shouldIgnoreTimeUpdate(true, null, 12)).toBe(true);
    expect(shouldIgnoreTimeUpdate(false, 150, 12)).toBe(true);
    expect(shouldIgnoreTimeUpdate(false, 150, 149.4)).toBe(false);
    expect(shouldIgnoreTimeUpdate(false, null, 12)).toBe(false);

    expect(formatSeekStatus({ pendingSeek: 125, buffering: true, loading: false, isLive: false })).toBe(
      "Saltando a 2:05…"
    );
    expect(formatSeekStatus({ pendingSeek: null, buffering: true, loading: false, isLive: false })).toBe(
      "Cargando…"
    );
    expect(formatSeekStatus({ pendingSeek: null, buffering: false, loading: true, isLive: true })).toBe(
      "Conectando directo…"
    );
    expect(formatSeekStatus({ pendingSeek: null, buffering: false, loading: false, isLive: false })).toBeNull();
  });
});

import { appConfig } from "../config";
import type {
  AuthSession,
  HomeData,
  LiveChannel,
  MediaItem,
  MediaSourceInfo,
  PublicUser,
  RemoteDeviceSession,
  SearchResults,
  SeasonGroup,
  ServerPublicInfo
} from "../types";
import { buildImageUrl, buildUserAvatarUrl, getDeviceId, jfFetch } from "./client";

/* eslint-disable @typescript-eslint/no-explicit-any */

export const TICKS_PER_SECOND = 10_000_000;

export function ticksToMinutes(ticks?: number): number {
  if (!ticks || ticks <= 0) return 0;
  return Math.max(1, Math.round(ticks / (TICKS_PER_SECOND * 60)));
}

export function computeEpgProgress(startIso?: string, endIso?: string, nowMs = Date.now()): number {
  if (!startIso || !endIso) return 0;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.max(0, Math.min(1, (nowMs - start) / (end - start)));
}

function mapMediaSource(src: any): MediaSourceInfo {
  const streams = Array.isArray(src.MediaStreams)
    ? src.MediaStreams.map((s: any) => ({
        index: Number(s.Index ?? 0),
        type: String(s.Type || ""),
        language: s.Language || undefined,
        displayTitle: s.DisplayTitle || s.Title || s.Language || `Track ${s.Index ?? 0}`,
        codec: s.Codec || undefined,
        isDefault: Boolean(s.IsDefault),
        deliveryUrl: s.DeliveryUrl || undefined,
        isTextSubtitleStream: Boolean(s.IsTextSubtitleStream)
      }))
    : [];

  return {
    id: String(src.Id || ""),
    name: String(src.Name || src.Container || "Source"),
    container: src.Container || undefined,
    bitrate: typeof src.Bitrate === "number" ? src.Bitrate : undefined,
    size: typeof src.Size === "number" ? src.Size : undefined,
    isRemote: Boolean(src.IsRemote),
    protocol: src.Protocol ? String(src.Protocol) : undefined,
    supportsDirectPlay: Boolean(src.SupportsDirectPlay),
    supportsTranscoding: Boolean(src.SupportsTranscoding),
    transcodingUrl: src.TranscodingUrl || undefined,
    liveStreamId: src.LiveStreamId ? String(src.LiveStreamId) : undefined,
    path: src.Path || undefined,
    streams
  };
}

function extractQualityTag(raw: any): string | undefined {
  const videoStream = raw?.MediaSources?.[0]?.MediaStreams?.find((s: any) => s.Type === "Video");
  if (!videoStream) return undefined;
  const width = Number(videoStream.Width || 0);
  const res = width >= 3600 ? "4K" : width >= 1800 ? "1080p" : width >= 1200 ? "720p" : "SD";
  const range = videoStream.VideoRangeType || videoStream.VideoRange;
  if (range && String(range).toUpperCase() !== "SDR") {
    return `${res} ${String(range).toUpperCase()}`;
  }
  return res;
}

export function mapJellyfinItem(raw: any): MediaItem {
  const id = String(raw.Id);
  const runtimeTicks = typeof raw.RunTimeTicks === "number" ? raw.RunTimeTicks : undefined;
  const positionTicks = typeof raw.UserData?.PlaybackPositionTicks === "number" ? raw.UserData.PlaybackPositionTicks : 0;
  const progressRatio =
    runtimeTicks && runtimeTicks > 0 && positionTicks > 0
      ? Math.min(0.99, positionTicks / runtimeTicks)
      : undefined;

  const primaryTag = raw.ImageTags?.Primary || raw.SeriesPrimaryImageTag;
  const posterTargetId = raw.ImageTags?.Primary ? id : raw.SeriesId || id;
  const backdropTag = raw.BackdropImageTags?.[0] || raw.ParentBackdropImageTags?.[0];
  const backdropTargetId = raw.BackdropImageTags?.[0] ? id : raw.ParentBackdropItemId || raw.SeriesId || id;

  const cast = Array.isArray(raw.People)
    ? raw.People.filter((p: any) => p.Type === "Actor" || p.Type === "Director")
        .slice(0, 6)
        .map((p: any) => String(p.Name))
    : undefined;

  const mediaSources = Array.isArray(raw.MediaSources) ? raw.MediaSources.map(mapMediaSource) : undefined;

  return {
    id,
    name: String(raw.Name || "Untitled"),
    type: String(raw.Type || "Movie"),
    year: typeof raw.ProductionYear === "number" ? raw.ProductionYear : undefined,
    overview: raw.Overview || undefined,
    genres: Array.isArray(raw.Genres) ? raw.Genres.map(String) : [],
    communityRating: typeof raw.CommunityRating === "number" ? Number(raw.CommunityRating.toFixed(1)) : undefined,
    officialRating: raw.OfficialRating || undefined,
    runtimeTicks,
    progressRatio,
    positionTicks,
    isFavorite: Boolean(raw.UserData?.IsFavorite),
    seriesName: raw.SeriesName || undefined,
    seriesId: raw.SeriesId || undefined,
    seasonNumber: typeof raw.ParentIndexNumber === "number" ? raw.ParentIndexNumber : undefined,
    episodeNumber: typeof raw.IndexNumber === "number" ? raw.IndexNumber : undefined,
    posterUrl: primaryTag ? buildImageUrl(posterTargetId, "Primary", { width: 360, tag: primaryTag }) : undefined,
    backdropUrl: backdropTag
      ? buildImageUrl(backdropTargetId, "Backdrop", { width: 1280, tag: backdropTag })
      : primaryTag
        ? buildImageUrl(posterTargetId, "Primary", { width: 960, tag: primaryTag })
        : undefined,
    qualityTag: extractQualityTag(raw),
    cast,
    mediaSources
  };
}

export function formatEpgTimeRange(startIso?: string, endIso?: string): string {
  if (!startIso || !endIso) return "";
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";
  const fmt = (d: Date) =>
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function groupDuplicateChannels(channels: LiveChannel[]): LiveChannel[] {
  const byKey = new Map<string, LiveChannel[]>();
  for (const ch of channels) {
    const key = ch.name.trim().toLowerCase().replace(/\s+/g, " ");
    const list = byKey.get(key);
    if (list) list.push(ch);
    else byKey.set(key, [ch]);
  }

  const grouped: LiveChannel[] = [];
  for (const list of byKey.values()) {
    list.sort((a, b) => {
      const score = (c: LiveChannel) =>
        (c.isFavorite ? 4 : 0) + (c.currentProgram ? 2 : 0) + (c.logoUrl ? 1 : 0);
      return score(b) - score(a);
    });
    const [primary, ...rest] = list;
    grouped.push({
      ...primary,
      isFavorite: list.some((c) => c.isFavorite),
      alternatives: rest.length > 0 ? list : undefined
    });
  }
  return grouped;
}

export function mapLiveChannel(raw: any): LiveChannel {
  const id = String(raw.Id);
  const current = raw.CurrentProgram;
  const primaryTag = raw.ImageTags?.Primary;
  const tags: string[] = [];
  if (Array.isArray(raw.Tags)) {
    for (const t of raw.Tags) {
      if (typeof t === "string" && t.trim()) tags.push(t.trim());
    }
  }
  if (Array.isArray(raw.Genres)) {
    for (const g of raw.Genres) {
      if (typeof g === "string" && g.trim() && !tags.includes(g.trim())) tags.push(g.trim());
    }
  }
  return {
    id,
    name: String(raw.Name || "Channel"),
    number: String(raw.ChannelNumber || raw.Number || "—"),
    logoUrl: primaryTag ? buildImageUrl(id, "Primary", { width: 220, tag: primaryTag }) : undefined,
    isFavorite: Boolean(raw.UserData?.IsFavorite),
    tags,
    currentProgram: current
      ? {
          id: String(current.Id || ""),
          name: String(current.Name || "Live Broadcast"),
          overview: current.Overview || undefined,
          startDate: current.StartDate,
          endDate: current.EndDate
        }
      : undefined,
    progressRatio: computeEpgProgress(current?.StartDate, current?.EndDate)
  };
}

export function mapCastSession(raw: any): RemoteDeviceSession | null {
  if (!raw || !raw.Id || !raw.SupportsRemoteControl) return null;
  const nowItem = raw.NowPlayingItem;
  const nowPlayingTitle = nowItem
    ? nowItem.SeriesName
      ? `${nowItem.SeriesName} · ${nowItem.Name}`
      : String(nowItem.Name || "")
    : undefined;

  return {
    id: String(raw.Id),
    deviceId: String(raw.DeviceId || ""),
    deviceName: String(raw.DeviceName || raw.Client || "Dispositivo"),
    client: String(raw.Client || "Jellyfin"),
    userName: raw.UserName ? String(raw.UserName) : undefined,
    nowPlayingTitle: nowPlayingTitle || undefined,
    isPaused: Boolean(raw.PlayState?.IsPaused)
  };
}

export function buildBrowserDeviceProfile(isLive = false) {
  return {
    Name: "Cooper Web",
    MaxStreamingBitrate: 40_000_000,
    MaxStaticBitrate: 40_000_000,
    MusicStreamingTranscodingBitrate: 384_000,
    DirectPlayProfiles: [
      { Container: "mp4,m4v", Type: "Video", VideoCodec: "h264", AudioCodec: "aac,mp3,opus" },
      { Container: "webm", Type: "Video", VideoCodec: "vp8,vp9", AudioCodec: "opus,vorbis" }
    ],
    TranscodingProfiles: [
      {
        Container: "ts",
        Type: "Video",
        AudioCodec: "aac,mp3",
        VideoCodec: "h264",
        Context: "Streaming",
        Protocol: "hls",
        MaxAudioChannels: "2",
        MinSegments: isLive ? "2" : "1",
        BreakOnNonKeyFrames: true
      }
    ],
    SubtitleProfiles: [
      { Format: "vtt", Method: "External" },
      { Format: "srt", Method: "External" },
      { Format: "ass", Method: "Encode" },
      { Format: "ssa", Method: "Encode" },
      { Format: "pgssub", Method: "Encode" }
    ]
  };
}

export function buildSearchUrls(userId: string, query: string): { moviesUrl: string; seriesUrl: string } {
  const encoded = encodeURIComponent(query.trim());
  const fields = "Overview,Genres,CommunityRating";
  const base = `/Users/${userId}/Items?SearchTerm=${encoded}&Recursive=true&Limit=12&Fields=${fields}`;
  return {
    moviesUrl: `${base}&IncludeItemTypes=Movie`,
    seriesUrl: `${base}&IncludeItemTypes=Series`
  };
}

export const jellyfinApi = {
  async getPublicInfo(): Promise<ServerPublicInfo> {
    return jfFetch<ServerPublicInfo>("/System/Info/Public", { timeoutMs: 6000 });
  },

  async getPublicUsers(): Promise<PublicUser[]> {
    try {
      const users = await jfFetch<PublicUser[]>("/Users/Public", { timeoutMs: 6000 });
      return Array.isArray(users) ? users : [];
    } catch {
      return [];
    }
  },

  async authenticate(username: string, password: string): Promise<AuthSession> {
    const res = await jfFetch<any>("/Users/AuthenticateByName", {
      method: "POST",
      body: { Username: username, Pw: password }
    });
    const user = res.User || {};
    return {
      userId: String(user.Id),
      username: String(user.Name || username),
      token: String(res.AccessToken),
      serverId: String(res.ServerId || ""),
      isAdmin: Boolean(user.Policy?.IsAdministrator),
      isDemo: false,
      avatarUrl: buildUserAvatarUrl(String(user.Id), user.PrimaryImageTag)
    };
  },

  async getHomeData(session: AuthSession): Promise<HomeData> {
    const fields = "Overview,Genres,CommunityRating,OfficialRating,MediaSources,BasicSyncInfo";
    const [resumeRes, moviesRes, seriesRes, favRes, channelsRes] = await Promise.all([
      jfFetch<any>(`/Users/${session.userId}/Items/Resume?Limit=12&MediaTypes=Video&Fields=${fields}`, {
        token: session.token
      }).catch(() => ({ Items: [] })),
      jfFetch<any>(
        `/Users/${session.userId}/Items?IncludeItemTypes=Movie&Recursive=true&SortBy=DateCreated&SortOrder=Descending&Limit=16&Fields=${fields}`,
        { token: session.token }
      ).catch(() => ({ Items: [] })),
      jfFetch<any>(
        `/Users/${session.userId}/Items?IncludeItemTypes=Series&Recursive=true&SortBy=DateCreated&SortOrder=Descending&Limit=16&Fields=${fields}`,
        { token: session.token }
      ).catch(() => ({ Items: [] })),
      jfFetch<any>(
        `/Users/${session.userId}/Items?Filters=IsFavorite&Recursive=true&IncludeItemTypes=Movie,Series&Limit=16&Fields=${fields}`,
        { token: session.token }
      ).catch(() => ({ Items: [] })),
      appConfig.enableLiveTv
        ? jfFetch<any>(
            `/LiveTv/Channels?UserId=${session.userId}&AddCurrentProgram=true&EnableImages=true&EnableUserData=true&EnableFavoriteSorting=true&Fields=Tags&Limit=100`,
            { token: session.token }
          ).catch(() => ({ Items: [] }))
        : Promise.resolve({ Items: [] })
    ]);

    const resumeItems = (resumeRes?.Items || []).map(mapJellyfinItem);
    const latestMovies = (moviesRes?.Items || []).map(mapJellyfinItem);
    const latestSeries = (seriesRes?.Items || []).map(mapJellyfinItem);
    const favorites = (favRes?.Items || []).map(mapJellyfinItem);
    const liveChannels = groupDuplicateChannels((channelsRes?.Items || []).map(mapLiveChannel)).sort(
      (a, b) => {
        const score = (c: LiveChannel) => (c.isFavorite ? 2 : 0) + (c.currentProgram ? 1 : 0);
        return score(b) - score(a);
      }
    );

    const heroPool = [...latestMovies.slice(0, 3), ...latestSeries.slice(0, 2)].filter((i) => i.backdropUrl);
    const heroItems = heroPool.length ? heroPool.slice(0, 4) : [...latestMovies, ...latestSeries].slice(0, 3);

    return { heroItems, resumeItems, latestMovies, latestSeries, liveChannels, favorites };
  },

  async getCatalog(
    session: AuthSession,
    kind: "movies" | "series" | "favorites",
    opts: { genre?: string; sortBy?: string; startIndex?: number; limit?: number } = {}
  ): Promise<{ items: MediaItem[]; totalCount: number }> {
    const params = new URLSearchParams({
      Recursive: "true",
      Limit: String(opts.limit ?? 36),
      StartIndex: String(opts.startIndex ?? 0),
      Fields: "Overview,Genres,CommunityRating,OfficialRating,MediaSources"
    });

    if (kind === "movies") params.set("IncludeItemTypes", "Movie");
    else if (kind === "series") params.set("IncludeItemTypes", "Series");
    else {
      params.set("IncludeItemTypes", "Movie,Series");
      params.set("Filters", "IsFavorite");
    }

    if (opts.genre && opts.genre !== "All") {
      params.set("Genres", opts.genre);
    }

    if (opts.sortBy === "rating") {
      params.set("SortBy", "CommunityRating,SortName");
      params.set("SortOrder", "Descending");
    } else if (opts.sortBy === "name") {
      params.set("SortBy", "SortName");
      params.set("SortOrder", "Ascending");
    } else {
      params.set("SortBy", "DateCreated,SortName");
      params.set("SortOrder", "Descending");
    }

    const res = await jfFetch<any>(`/Users/${session.userId}/Items?${params.toString()}`, {
      token: session.token
    });
    return {
      items: (res?.Items || []).map(mapJellyfinItem),
      totalCount: Number(res?.TotalRecordCount ?? 0)
    };
  },

  async getItemDetail(session: AuthSession, itemId: string): Promise<MediaItem> {
    const raw = await jfFetch<any>(`/Users/${session.userId}/Items/${itemId}`, {
      token: session.token
    });
    return mapJellyfinItem(raw);
  },

  async getSeasons(session: AuthSession, seriesId: string): Promise<SeasonGroup[]> {
    const res = await jfFetch<any>(`/Shows/${seriesId}/Seasons?userId=${session.userId}`, {
      token: session.token
    });
    return (res?.Items || []).map((s: any) => ({
      id: String(s.Id),
      name: String(s.Name || `Season ${s.IndexNumber ?? 1}`),
      indexNumber: Number(s.IndexNumber ?? 1)
    }));
  },

  async getEpisodes(session: AuthSession, seriesId: string, seasonId: string): Promise<MediaItem[]> {
    const res = await jfFetch<any>(
      `/Shows/${seriesId}/Episodes?userId=${session.userId}&seasonId=${seasonId}&Fields=Overview,MediaSources`,
      { token: session.token }
    );
    return (res?.Items || []).map(mapJellyfinItem);
  },

  async search(session: AuthSession, query: string, signal?: AbortSignal): Promise<SearchResults> {
    const q = query.trim();
    if (!q) return { movies: [], series: [], channels: [] };
    const { moviesUrl, seriesUrl } = buildSearchUrls(session.userId, q);
    const [moviesRes, seriesRes, channelsRes] = await Promise.all([
      jfFetch<any>(moviesUrl, { token: session.token, signal }).catch(() => ({ Items: [] })),
      jfFetch<any>(seriesUrl, { token: session.token, signal }).catch(() => ({ Items: [] })),
      appConfig.enableLiveTv
        ? jfFetch<any>(
            `/LiveTv/Channels?UserId=${session.userId}&AddCurrentProgram=true&EnableImages=true&EnableUserData=true&EnableFavoriteSorting=true&Fields=Tags&Limit=1000`,
            { token: session.token, signal }
          ).catch(() => ({ Items: [] }))
        : Promise.resolve({ Items: [] })
    ]);

    const movies = (moviesRes?.Items || []).map(mapJellyfinItem);
    const series = (seriesRes?.Items || []).map(mapJellyfinItem);
    const ql = q.toLowerCase();
    const channels = groupDuplicateChannels((channelsRes?.Items || []).map(mapLiveChannel))
      .filter(
        (c: LiveChannel) =>
          c.name.toLowerCase().includes(ql) ||
          c.number.toLowerCase().includes(ql) ||
          c.currentProgram?.name.toLowerCase().includes(ql) ||
          (c.tags || []).some((t) => t.toLowerCase().includes(ql))
      )
      .slice(0, 12);

    return {
      movies,
      series,
      channels
    };
  },

  async toggleFavorite(session: AuthSession, itemId: string, nextValue: boolean): Promise<boolean> {
    await jfFetch(`/Users/${session.userId}/FavoriteItems/${itemId}`, {
      method: nextValue ? "POST" : "DELETE",
      token: session.token
    });
    return nextValue;
  },

  async getLiveChannels(session: AuthSession): Promise<LiveChannel[]> {
    const res = await jfFetch<any>(
      `/LiveTv/Channels?UserId=${session.userId}&AddCurrentProgram=true&EnableImages=true&EnableUserData=true&EnableFavoriteSorting=true&Fields=Tags&Limit=1000`,
      { token: session.token }
    );
    return (res?.Items || []).map(mapLiveChannel);
  },

  async getPlaybackInfo(
    session: AuthSession,
    itemId: string,
    opts: {
      mediaSourceId?: string;
      audioStreamIndex?: number;
      subtitleStreamIndex?: number;
      maxBitrate?: number;
      isLive?: boolean;
    } = {}
  ): Promise<{
    playSessionId: string;
    liveStreamId?: string;
    mediaSource: MediaSourceInfo | null;
    streamUrl: string;
    isHls: boolean;
  }> {
    const isLive = Boolean(opts.isLive);
    const profile = buildBrowserDeviceProfile(isLive);
    if (opts.maxBitrate) {
      profile.MaxStreamingBitrate = opts.maxBitrate;
    }

    const body: Record<string, unknown> = {
      UserId: session.userId,
      DeviceProfile: profile,
      AutoOpenLiveStream: true,
      EnableDirectPlay: !isLive && !opts.maxBitrate && opts.audioStreamIndex === undefined,
      EnableDirectStream: true,
      EnableTranscoding: true
    };
    if (opts.mediaSourceId) body.MediaSourceId = opts.mediaSourceId;
    if (opts.audioStreamIndex !== undefined) body.AudioStreamIndex = opts.audioStreamIndex;
    if (opts.subtitleStreamIndex !== undefined) body.SubtitleStreamIndex = opts.subtitleStreamIndex;

    const res = await jfFetch<any>(`/Items/${itemId}/PlaybackInfo?UserId=${session.userId}`, {
      method: "POST",
      token: session.token,
      body,
      timeoutMs: isLive ? 25_000 : 15_000
    });

    const playSessionId = String(res.PlaySessionId || "");
    const rawSource =
      (opts.mediaSourceId
        ? res.MediaSources?.find((s: any) => s.Id === opts.mediaSourceId)
        : null) || res.MediaSources?.[0];

    const mediaSource = rawSource ? mapMediaSource(rawSource) : null;
    const liveStreamId =
      mediaSource?.liveStreamId || (rawSource?.LiveStreamId ? String(rawSource.LiveStreamId) : undefined);

    if (rawSource?.TranscodingUrl) {
      const separator = rawSource.TranscodingUrl.includes("?") ? "&" : "?";
      const normalized = rawSource.TranscodingUrl.startsWith("/")
        ? `${appConfig.apiBase}${rawSource.TranscodingUrl}`
        : rawSource.TranscodingUrl;
      const streamUrl = normalized.includes("api_key=")
        ? normalized
        : `${normalized}${separator}api_key=${encodeURIComponent(session.token)}`;
      return { playSessionId, liveStreamId, mediaSource, streamUrl, isHls: streamUrl.includes(".m3u8") };
    }

    const params = new URLSearchParams({
      MediaSourceId: mediaSource?.id || itemId,
      DeviceId: getDeviceId(),
      api_key: session.token,
      PlaySessionId: playSessionId,
      VideoCodec: "h264",
      AudioCodec: "aac",
      VideoBitrate: String(opts.maxBitrate || 20_000_000),
      AudioBitrate: "384000",
      TranscodingMaxAudioChannels: "2"
    });
    if (liveStreamId) params.set("LiveStreamId", liveStreamId);
    if (opts.audioStreamIndex !== undefined) params.set("AudioStreamIndex", String(opts.audioStreamIndex));

    const streamUrl = `${appConfig.apiBase}/Videos/${itemId}/master.m3u8?${params.toString()}`;
    return { playSessionId, liveStreamId, mediaSource, streamUrl, isHls: true };
  },

  buildSubtitleUrl(session: AuthSession, itemId: string, mediaSourceId: string, streamIndex: number): string {
    return `${appConfig.apiBase}/Videos/${itemId}/${mediaSourceId}/Subtitles/${streamIndex}/0/Stream.vtt?api_key=${encodeURIComponent(session.token)}`;
  },

  async reportPlayback(
    session: AuthSession,
    event: "start" | "progress" | "stop",
    payload: {
      itemId: string;
      mediaSourceId?: string;
      playSessionId?: string;
      liveStreamId?: string;
      positionSec: number;
      isPaused?: boolean;
    }
  ): Promise<void> {
    const endpoint =
      event === "start"
        ? "/Sessions/Playing"
        : event === "progress"
          ? "/Sessions/Playing/Progress"
          : "/Sessions/Playing/Stopped";

    const body: Record<string, unknown> = {
      ItemId: payload.itemId,
      MediaSourceId: payload.mediaSourceId,
      PlaySessionId: payload.playSessionId,
      PositionTicks: Math.max(0, Math.floor(payload.positionSec * TICKS_PER_SECOND)),
      IsPaused: Boolean(payload.isPaused),
      PlayMethod: "Transcode"
    };
    if (payload.liveStreamId) {
      body.LiveStreamId = payload.liveStreamId;
    }

    await jfFetch(endpoint, {
      method: "POST",
      token: session.token,
      body
    }).catch(() => {});
  },

  async closeLiveStream(
    session: AuthSession,
    payload: { liveStreamId?: string; playSessionId?: string }
  ): Promise<void> {
    const tasks: Promise<unknown>[] = [];
    if (payload.liveStreamId) {
      tasks.push(
        jfFetch(`/LiveStreams/Close?LiveStreamId=${encodeURIComponent(payload.liveStreamId)}`, {
          method: "POST",
          token: session.token,
          timeoutMs: 6000
        }).catch(() => {})
      );
    }
    if (payload.playSessionId) {
      const params = new URLSearchParams({
        deviceId: getDeviceId(),
        playSessionId: payload.playSessionId
      });
      tasks.push(
        jfFetch(`/Videos/ActiveEncodings?${params.toString()}`, {
          method: "DELETE",
          token: session.token,
          timeoutMs: 6000
        }).catch(() => {})
      );
    }
    await Promise.allSettled(tasks);
  },

  async getCastDevices(session: AuthSession): Promise<RemoteDeviceSession[]> {
    const myDeviceId = getDeviceId();
    const res = await jfFetch<any[]>("/Sessions", { token: session.token });
    if (!Array.isArray(res)) return [];
    return res
      .map(mapCastSession)
      .filter((s): s is RemoteDeviceSession => s !== null && s.deviceId !== myDeviceId);
  },

  async castPlayItem(
    session: AuthSession,
    targetSessionId: string,
    itemId: string,
    startPositionSec = 0
  ): Promise<void> {
    const params = new URLSearchParams({
      PlayCommand: "PlayNow",
      ItemIds: itemId
    });
    if (startPositionSec > 5) {
      params.set("StartPositionTicks", String(Math.floor(startPositionSec * TICKS_PER_SECOND)));
    }
    await jfFetch(`/Sessions/${encodeURIComponent(targetSessionId)}/Playing?${params.toString()}`, {
      method: "POST",
      token: session.token
    });
  },

  async castPlaystate(
    session: AuthSession,
    targetSessionId: string,
    command: "PlayPause" | "Stop"
  ): Promise<void> {
    await jfFetch(`/Sessions/${encodeURIComponent(targetSessionId)}/Playing/${command}`, {
      method: "POST",
      token: session.token
    });
  }
};

import type {
  AuthSession,
  HomeData,
  LiveChannel,
  MediaItem,
  SearchResults,
  SeasonGroup
} from "../types";
import { jellyfinApi } from "./jellyfin";
import { demoApi } from "./mock";

export const mediaApi = {
  getPublicInfo: jellyfinApi.getPublicInfo,
  getPublicUsers: jellyfinApi.getPublicUsers,
  authenticate: jellyfinApi.authenticate,
  createDemoSession: demoApi.createDemoSession,
  buildSubtitleUrl: jellyfinApi.buildSubtitleUrl,

  async getHomeData(session: AuthSession): Promise<HomeData> {
    return session.isDemo ? demoApi.getHomeData() : jellyfinApi.getHomeData(session);
  },

  async getCatalog(
    session: AuthSession,
    kind: "movies" | "series" | "favorites",
    opts?: { genre?: string; sortBy?: string; startIndex?: number; limit?: number }
  ): Promise<{ items: MediaItem[]; totalCount: number }> {
    return session.isDemo ? demoApi.getCatalog(kind) : jellyfinApi.getCatalog(session, kind, opts);
  },

  async getItemDetail(session: AuthSession, itemId: string): Promise<MediaItem> {
    return session.isDemo ? demoApi.getItemDetail(itemId) : jellyfinApi.getItemDetail(session, itemId);
  },

  async getSeasons(session: AuthSession, seriesId: string): Promise<SeasonGroup[]> {
    return session.isDemo ? demoApi.getSeasons() : jellyfinApi.getSeasons(session, seriesId);
  },

  async getEpisodes(session: AuthSession, seriesId: string, seasonId: string): Promise<MediaItem[]> {
    return session.isDemo ? demoApi.getEpisodes() : jellyfinApi.getEpisodes(session, seriesId, seasonId);
  },

  async search(session: AuthSession, query: string, signal?: AbortSignal): Promise<SearchResults> {
    return session.isDemo ? demoApi.search(query) : jellyfinApi.search(session, query, signal);
  },

  async toggleFavorite(session: AuthSession, itemId: string, nextValue: boolean): Promise<boolean> {
    if (session.isDemo) return nextValue;
    return jellyfinApi.toggleFavorite(session, itemId, nextValue);
  },

  async getLiveChannels(session: AuthSession): Promise<LiveChannel[]> {
    return session.isDemo ? demoApi.getLiveChannels() : jellyfinApi.getLiveChannels(session);
  },

  async getPlaybackInfo(
    session: AuthSession,
    itemId: string,
    opts?: {
      mediaSourceId?: string;
      audioStreamIndex?: number;
      subtitleStreamIndex?: number;
      maxBitrate?: number;
      isLive?: boolean;
    }
  ) {
    return session.isDemo ? demoApi.getPlaybackInfo() : jellyfinApi.getPlaybackInfo(session, itemId, opts);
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
  ) {
    if (session.isDemo) return;
    return jellyfinApi.reportPlayback(session, event, payload);
  },

  async closeLiveStream(
    session: AuthSession,
    payload: { liveStreamId?: string; playSessionId?: string }
  ) {
    if (session.isDemo) return;
    return jellyfinApi.closeLiveStream(session, payload);
  },

  async getCastDevices(session: AuthSession) {
    if (session.isDemo) {
      return [
        {
          id: "demo-tv",
          deviceId: "demo-tv-device",
          deviceName: "Living Room TV (Demo)",
          client: "Jellyfin Android TV",
          userName: session.username
        }
      ];
    }
    return jellyfinApi.getCastDevices(session);
  },

  async castPlayItem(
    session: AuthSession,
    targetSessionId: string,
    itemId: string,
    startPositionSec = 0
  ) {
    if (session.isDemo) return;
    return jellyfinApi.castPlayItem(session, targetSessionId, itemId, startPositionSec);
  },

  async castPlaystate(
    session: AuthSession,
    targetSessionId: string,
    command: "PlayPause" | "Stop"
  ) {
    if (session.isDemo) return;
    return jellyfinApi.castPlaystate(session, targetSessionId, command);
  }
};

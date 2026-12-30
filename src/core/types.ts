export interface CooperConfig {
  brandName: string;
  brandTagline: string;
  accentColor: string;
  logoUrl: string;
  loaderUrl: string;
  faviconUrl: string;
  enableLiveTv: boolean;
  enableDemo: boolean;
  defaultLang: "es" | "en";
  apiBase: string;
}

export interface ServerPublicInfo {
  Id: string;
  ServerName: string;
  Version: string;
  ProductName?: string;
}

export interface PublicUser {
  Id: string;
  Name: string;
  HasPassword?: boolean;
  PrimaryImageTag?: string;
}

export interface AuthSession {
  userId: string;
  username: string;
  token: string;
  serverId: string;
  isAdmin: boolean;
  isDemo: boolean;
  avatarUrl?: string;
}

export interface MediaStreamInfo {
  index: number;
  type: "Video" | "Audio" | "Subtitle" | string;
  language?: string;
  displayTitle: string;
  codec?: string;
  isDefault?: boolean;
  deliveryUrl?: string;
  isTextSubtitleStream?: boolean;
}

export interface MediaSourceInfo {
  id: string;
  name: string;
  container?: string;
  bitrate?: number;
  size?: number;
  isRemote?: boolean;
  protocol?: string;
  supportsDirectPlay?: boolean;
  supportsTranscoding?: boolean;
  transcodingUrl?: string;
  liveStreamId?: string;
  path?: string;
  streams: MediaStreamInfo[];
}

export interface MediaItem {
  id: string;
  name: string;
  type: "Movie" | "Series" | "Episode" | "TvChannel" | string;
  year?: number;
  overview?: string;
  genres: string[];
  communityRating?: number;
  officialRating?: string;
  runtimeTicks?: number;
  progressRatio?: number;
  positionTicks?: number;
  isFavorite?: boolean;
  seriesName?: string;
  seriesId?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  posterUrl?: string;
  backdropUrl?: string;
  qualityTag?: string;
  sourceTag?: string;
  cast?: string[];
  mediaSources?: MediaSourceInfo[];
}

export interface SeasonGroup {
  id: string;
  name: string;
  indexNumber: number;
}

export interface LiveProgram {
  id: string;
  name: string;
  overview?: string;
  startDate?: string;
  endDate?: string;
}

export interface LiveChannel {
  id: string;
  name: string;
  number: string;
  logoUrl?: string;
  isFavorite?: boolean;
  tags?: string[];
  currentProgram?: LiveProgram;
  nextProgram?: LiveProgram;
  progressRatio: number;
  alternatives?: LiveChannel[];
}

export interface HomeData {
  heroItems: MediaItem[];
  resumeItems: MediaItem[];
  latestMovies: MediaItem[];
  latestSeries: MediaItem[];
  liveChannels: LiveChannel[];
  favorites: MediaItem[];
}

export interface SearchResults {
  movies: MediaItem[];
  series: MediaItem[];
  channels: LiveChannel[];
}

export interface PlayerSession {
  item: MediaItem;
  isLive?: boolean;
  mediaSourceId?: string;
  startPositionSec?: number;
  nextEpisode?: MediaItem | null;
  liveChannel?: LiveChannel;
}

export interface RemoteDeviceSession {
  id: string;
  deviceId: string;
  deviceName: string;
  client: string;
  userName?: string;
  nowPlayingTitle?: string;
  isPaused?: boolean;
}

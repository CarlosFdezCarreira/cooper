import type {
  AuthSession,
  HomeData,
  LiveChannel,
  MediaItem,
  SearchResults,
  SeasonGroup
} from "../types";

const DEMO_HLS = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

function svgArt(title: string, subtitle: string, c1: string, c2: string, wide = false): string {
  const w = wide ? 1280 : 400;
  const h = wide ? 720 : 600;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="#07090f"/>
      </linearGradient>
      <radialGradient id="r" cx="${wide ? "72%" : "50%"}" cy="35%" r="55%">
        <stop offset="0%" stop-color="${c2}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <rect width="${w}" height="${h}" fill="url(#r)"/>
    <circle cx="${wide ? 920 : 200}" cy="${wide ? 280 : 210}" r="${wide ? 170 : 100}" fill="none" stroke="${c2}" stroke-opacity="0.35" stroke-width="2"/>
    <text x="${wide ? 64 : 28}" y="${wide ? 620 : 515}" font-family="system-ui,sans-serif" font-size="${wide ? 54 : 32}" font-weight="800" fill="#f8fafc">${title}</text>
    <text x="${wide ? 64 : 28}" y="${wide ? 664 : 552}" font-family="system-ui,sans-serif" font-size="${wide ? 22 : 14}" font-weight="600" fill="rgba(248,250,252,0.6)">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DEMO_MOVIES: MediaItem[] = [
  {
    id: "demo-interstellar",
    name: "Interstellar",
    type: "Movie",
    year: 2014,
    overview: "A team of explorers travels through a newly discovered wormhole in space to ensure humanity's survival.",
    genres: ["Sci-Fi", "Drama"],
    communityRating: 8.7,
    officialRating: "12+",
    runtimeTicks: 169 * 60 * 10_000_000,
    progressRatio: 0.36,
    positionTicks: 60 * 60 * 10_000_000,
    isFavorite: true,
    qualityTag: "4K HDR",
    cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain"],
    posterUrl: svgArt("Interstellar", "SCI-FI · 2014", "#0c1b33", "#38bdf8", false),
    backdropUrl: svgArt("Interstellar", "DEMO STREAM · 4K HDR", "#0c1b33", "#38bdf8", true),
    mediaSources: [
      {
        id: "demo-src-1",
        name: "4K HDR · Direct Play",
        container: "mkv",
        bitrate: 32_000_000,
        streams: [
          { index: 1, type: "Audio", language: "eng", displayTitle: "English (Original · 5.1)", isDefault: true },
          { index: 2, type: "Audio", language: "spa", displayTitle: "Español (Castellano)" },
          { index: 3, type: "Subtitle", language: "spa", displayTitle: "Español", isDefault: true, isTextSubtitleStream: true }
        ]
      }
    ]
  },
  {
    id: "demo-dune",
    name: "Dune: Part Two",
    type: "Movie",
    year: 2024,
    overview: "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
    genres: ["Sci-Fi", "Adventure"],
    communityRating: 8.6,
    officialRating: "12+",
    runtimeTicks: 166 * 60 * 10_000_000,
    isFavorite: false,
    qualityTag: "4K DV",
    cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson"],
    posterUrl: svgArt("Dune: Part Two", "SCI-FI · 2024", "#3b1d0c", "#f59e0b", false),
    backdropUrl: svgArt("Dune: Part Two", "DEMO STREAM · 4K DV", "#3b1d0c", "#f59e0b", true)
  }
];

const DEMO_SERIES: MediaItem[] = [
  {
    id: "demo-twin-peaks",
    name: "Twin Peaks",
    type: "Series",
    year: 1990,
    overview: "An idiosyncratic FBI agent investigates the murder of a young woman in the even more idiosyncratic logging town of Twin Peaks.",
    genres: ["Mystery", "Drama"],
    communityRating: 8.8,
    officialRating: "16+",
    runtimeTicks: 48 * 60 * 10_000_000,
    progressRatio: 0.52,
    isFavorite: true,
    qualityTag: "1080p",
    cast: ["Kyle MacLachlan", "Michael Ontkean", "Sheryl Lee"],
    posterUrl: svgArt("Twin Peaks", "MYSTERY · 1990", "#0c261c", "#34d399", false),
    backdropUrl: svgArt("Twin Peaks", "SPECIAL AGENT DALE COOPER", "#0c261c", "#34d399", true)
  }
];

const DEMO_CHANNELS: LiveChannel[] = [
  {
    id: "demo-ch-1",
    name: "Cooper Cinema 24h",
    number: "01",
    isFavorite: true,
    tags: ["Generalistas"],
    currentProgram: {
      id: "prog-1",
      name: "Classic Sci-Fi Marathon (Demo HLS)",
      startDate: new Date(Date.now() - 25 * 60_000).toISOString(),
      endDate: new Date(Date.now() + 35 * 60_000).toISOString()
    },
    progressRatio: 0.42
  },
  {
    id: "demo-ch-2",
    name: "Sports Live HD",
    number: "10",
    isFavorite: false,
    tags: ["Deportivos"],
    currentProgram: {
      id: "prog-2",
      name: "Grand Prix Qualifying Live",
      startDate: new Date(Date.now() - 40 * 60_000).toISOString(),
      endDate: new Date(Date.now() + 20 * 60_000).toISOString()
    },
    progressRatio: 0.66
  }
];

export const demoApi = {
  createDemoSession(): AuthSession {
    return {
      userId: "demo-user",
      username: "Demo Viewer",
      token: "demo-token",
      serverId: "demo-server",
      isAdmin: false,
      isDemo: true
    };
  },

  async getHomeData(): Promise<HomeData> {
    return {
      heroItems: [...DEMO_MOVIES, ...DEMO_SERIES],
      resumeItems: [DEMO_MOVIES[0], DEMO_SERIES[0]],
      latestMovies: DEMO_MOVIES,
      latestSeries: DEMO_SERIES,
      liveChannels: DEMO_CHANNELS,
      favorites: [DEMO_MOVIES[0], DEMO_SERIES[0]]
    };
  },

  async getCatalog(kind: "movies" | "series" | "favorites"): Promise<{ items: MediaItem[]; totalCount: number }> {
    const items =
      kind === "movies"
        ? DEMO_MOVIES
        : kind === "series"
          ? DEMO_SERIES
          : [...DEMO_MOVIES, ...DEMO_SERIES].filter((i) => i.isFavorite);
    return { items, totalCount: items.length };
  },

  async getItemDetail(id: string): Promise<MediaItem> {
    return [...DEMO_MOVIES, ...DEMO_SERIES].find((i) => i.id === id) || DEMO_MOVIES[0];
  },

  async getSeasons(): Promise<SeasonGroup[]> {
    return [{ id: "demo-s1", name: "Season 1", indexNumber: 1 }];
  },

  async getEpisodes(): Promise<MediaItem[]> {
    return [
      {
        id: "demo-ep-1",
        name: "Pilot",
        type: "Episode",
        seasonNumber: 1,
        episodeNumber: 1,
        runtimeTicks: 94 * 60 * 10_000_000,
        overview: "Special Agent Dale Cooper arrives in Twin Peaks to investigate the death of Laura Palmer.",
        genres: ["Mystery"],
        backdropUrl: DEMO_SERIES[0].backdropUrl
      }
    ];
  },

  async search(query: string): Promise<SearchResults> {
    const q = query.trim().toLowerCase();
    return {
      movies: DEMO_MOVIES.filter((m) => m.name.toLowerCase().includes(q)),
      series: DEMO_SERIES.filter((s) => s.name.toLowerCase().includes(q)),
      channels: DEMO_CHANNELS.filter((c) => c.name.toLowerCase().includes(q))
    };
  },

  async getLiveChannels(): Promise<LiveChannel[]> {
    return DEMO_CHANNELS;
  },

  async getPlaybackInfo() {
    return {
      playSessionId: "demo-session",
      liveStreamId: undefined as string | undefined,
      mediaSource: DEMO_MOVIES[0].mediaSources?.[0] || null,
      streamUrl: DEMO_HLS,
      isHls: true
    };
  }
};

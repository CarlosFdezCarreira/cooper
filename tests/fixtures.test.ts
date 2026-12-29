import { describe, expect, it } from "vitest";
import itemsFixture from "./fixtures/jellyfin-items.json";
import channelsFixture from "./fixtures/live-channels.json";
import sessionsFixture from "./fixtures/sessions.json";
import {
  groupDuplicateChannels,
  mapCastSession,
  mapJellyfinItem,
  mapLiveChannel
} from "../src/core/api/jellyfin";
import { sortMediaSources } from "../src/core/mediaSources";

describe("anonymized Jellyfin fixtures", () => {
  it("maps movie fixture and prioritizes local source over remote stream", () => {
    const item = mapJellyfinItem(itemsFixture[0]);
    expect(item.name).toBe("Solaris");
    expect(item.progressRatio).toBeCloseTo(0.25);
    expect(item.mediaSources).toHaveLength(2);

    const sorted = sortMediaSources(item.mediaSources ?? []);
    expect(sorted[0].origin).toBe("local");
    expect(sorted[0].source.id).toBe("src-local-1080");
    expect(sorted[1].origin).toBe("remote");
    expect(sorted[1].cached).toBe(true);
    expect(sorted[1].resolution).toBe("4K");
  });

  it("groups duplicate Live TV signals while preserving favorite and EPG", () => {
    const mapped = channelsFixture.map((raw) => mapLiveChannel(raw));
    const grouped = groupDuplicateChannels(mapped);

    expect(grouped).toHaveLength(2);
    const news = grouped.find((c) => c.name === "News 24");
    expect(news?.id).toBe("ch-news-hd");
    expect(news?.isFavorite).toBe(true);
    expect(news?.currentProgram?.name).toBe("Evening Report");
    expect(news?.alternatives).toHaveLength(2);
  });

  it("filters controllable remote cast sessions from sessions fixture", () => {
    const controllable = sessionsFixture
      .map((s) => mapCastSession(s))
      .filter((s) => s !== null);

    expect(controllable).toHaveLength(1);
    expect(controllable[0]).toMatchObject({
      id: "sess-tv-living",
      deviceName: "Living Room TV",
      nowPlayingTitle: "Outer Rim · The Signal",
      isPaused: false
    });
  });
});

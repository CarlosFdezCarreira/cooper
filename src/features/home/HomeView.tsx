import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { TICKS_PER_SECOND, ticksToMinutes } from "../../core/api/jellyfin";
import {
  activeViewSignal,
  detailItemIdSignal,
  homeDataSignal,
  homeLoadingSignal,
  playerSessionSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import type { LiveChannel, MediaItem } from "../../core/types";
import { LiveChannelCard, PosterCard, ResumeCard } from "../../ui/components/MediaCard";
import { Rail } from "../../ui/components/Rail";

export function HomeView() {
  const session = sessionSignal.value;
  const data = homeDataSignal.value;
  const loading = homeLoadingSignal.value;
  const [heroIdx, setHeroIdx] = useState(0);

  useEffect(() => {
    if (!session) return;
    let mounted = true;
    if (!homeDataSignal.value) homeLoadingSignal.value = true;

    mediaApi
      .getHomeData(session)
      .then((res) => {
        if (mounted) homeDataSignal.value = res;
      })
      .catch(() => {
        if (mounted) pushToast("No se pudo cargar la portada de Jellyfin");
      })
      .finally(() => {
        if (mounted) homeLoadingSignal.value = false;
      });

    return () => {
      mounted = false;
    };
  }, [session?.userId]);

  useEffect(() => {
    const count = data?.heroItems.length || 0;
    if (count < 2) return;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % count);
    }, 9000);
    return () => clearInterval(timer);
  }, [data?.heroItems.length]);

  const openItem = (id: string) => {
    detailItemIdSignal.value = id;
  };

  const playResume = (item: MediaItem) => {
    playerSessionSignal.value = {
      item,
      isLive: false,
      startPositionSec: item.positionTicks ? Math.floor(item.positionTicks / TICKS_PER_SECOND) : 0
    };
  };

  const playChannel = (channel: LiveChannel) => {
    playerSessionSignal.value = {
      item: {
        id: channel.id,
        name: channel.name,
        type: "TvChannel",
        genres: channel.tags || [],
        overview: channel.currentProgram?.name
      },
      isLive: true,
      liveChannel: channel
    };
  };

  if (loading && !data) {
    return (
      <main class="main-content" style={{ paddingTop: "calc(var(--nav-h) + 48px)", textAlign: "center", color: "var(--text-muted)" }}>
        Cargando biblioteca...
      </main>
    );
  }

  const hero = data?.heroItems[heroIdx % Math.max(1, data?.heroItems.length || 1)];

  return (
    <>
      {hero && (
        <section class="hero">
          <div class="hero-bg">
            {hero.backdropUrl && <img src={hero.backdropUrl} alt={hero.name} />}
          </div>
          <div class="hero-scrim" />
          <div class="hero-content">
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {hero.qualityTag && <span class="badge badge-tech">{hero.qualityTag}</span>}
              {hero.communityRating && <span class="badge badge-rating">★ {hero.communityRating}</span>}
              {hero.year && <span class="badge badge-tech">{hero.year}</span>}
              {hero.runtimeTicks && hero.type === "Movie" && (
                <span class="badge badge-tech">{ticksToMinutes(hero.runtimeTicks)} min</span>
              )}
            </div>
            <h1 class="hero-title">{hero.name}</h1>
            {hero.overview && <p class="hero-synopsis">{hero.overview}</p>}
            <div class="hero-actions">
              <button
                class="btn btn-primary"
                onClick={() => {
                  if (hero.type === "Series") openItem(hero.id);
                  else playResume(hero);
                }}
              >
                ▶ Reproducir
              </button>
              <button class="btn btn-glass" onClick={() => openItem(hero.id)}>
                Más información
              </button>
            </div>
          </div>
        </section>
      )}

      <main class="main-content" style={{ paddingTop: hero ? "0" : "calc(var(--nav-h) + 28px)" }}>
        {data?.resumeItems.length ? (
          <Rail title="Seguir viendo">
            {data.resumeItems.map((item) => (
              <ResumeCard key={item.id} item={item} onPlay={playResume} />
            ))}
          </Rail>
        ) : null}

        {data?.liveChannels.length ? (
          <Rail
            title="En directo ahora"
            live
            action={
              <button class="btn btn-ghost btn-sm" onClick={() => (activeViewSignal.value = "live")}>
                Ver guía →
              </button>
            }
          >
            {data.liveChannels.slice(0, 8).map((ch) => (
              <LiveChannelCard key={ch.id} channel={ch} onPlay={playChannel} />
            ))}
          </Rail>
        ) : null}

        {data?.latestMovies.length ? (
          <Rail
            title="Películas recientes"
            action={
              <button class="btn btn-ghost btn-sm" onClick={() => (activeViewSignal.value = "movies")}>
                Ver todas →
              </button>
            }
          >
            {data.latestMovies.map((item) => (
              <PosterCard key={item.id} item={item} onOpen={openItem} />
            ))}
          </Rail>
        ) : null}

        {data?.latestSeries.length ? (
          <Rail
            title="Series recientes"
            action={
              <button class="btn btn-ghost btn-sm" onClick={() => (activeViewSignal.value = "series")}>
                Ver todas →
              </button>
            }
          >
            {data.latestSeries.map((item) => (
              <PosterCard key={item.id} item={item} onOpen={openItem} />
            ))}
          </Rail>
        ) : null}

        {data?.favorites.length ? (
          <Rail title="Mi lista">
            {data.favorites.map((item) => (
              <PosterCard key={item.id} item={item} onOpen={openItem} />
            ))}
          </Rail>
        ) : null}
      </main>
    </>
  );
}

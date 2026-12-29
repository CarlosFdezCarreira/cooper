import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { TICKS_PER_SECOND, ticksToMinutes } from "../../core/api/jellyfin";
import {
  activeViewSignal,
  detailItemIdSignal,
  homeDataSignal,
  homeLoadingSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import { launchPlayback } from "../../core/state/playback";
import type { LiveChannel, MediaItem } from "../../core/types";
import { LiveChannelCard, PosterCard, ResumeCard } from "../../ui/components/MediaCard";
import { Rail } from "../../ui/components/Rail";
import { IconCheck, IconPlay, IconPlus } from "../../ui/icons";

function formatRuntime(ticks?: number): string | null {
  const mins = ticksToMinutes(ticks);
  if (!mins) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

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
        if (mounted) pushToast("No se pudo cargar la portada");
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
    }, 9500);
    return () => clearInterval(timer);
  }, [data?.heroItems.length]);

  const openItem = (id: string) => {
    detailItemIdSignal.value = id;
  };

  const playResume = (item: MediaItem) => {
    void launchPlayback({
      item,
      isLive: false,
      startPositionSec: item.positionTicks ? Math.floor(item.positionTicks / TICKS_PER_SECOND) : 0
    });
  };

  const playChannel = (channel: LiveChannel) => {
    void launchPlayback({
      item: {
        id: channel.id,
        name: channel.name,
        type: "TvChannel",
        genres: channel.tags || [],
        overview: channel.currentProgram?.name
      },
      isLive: true,
      liveChannel: channel
    });
  };

  const toggleHeroFavorite = async (hero: MediaItem) => {
    if (!session || !data) return;
    const next = !hero.isFavorite;
    await mediaApi.toggleFavorite(session, hero.id, next);
    homeDataSignal.value = {
      ...data,
      heroItems: data.heroItems.map((h) => (h.id === hero.id ? { ...h, isFavorite: next } : h))
    };
    pushToast(next ? "Añadido a Mi lista" : "Quitado de Mi lista");
  };

  if (loading && !data) {
    return (
      <main class="page-shell with-topbar-offset" style={{ textAlign: "center", color: "var(--cooper-text-muted)" }}>
        Cargando biblioteca...
      </main>
    );
  }

  const hero = data?.heroItems[heroIdx % Math.max(1, data?.heroItems.length || 1)];
  const heroMeta = hero
    ? [
        hero.year,
        hero.type === "Movie" ? formatRuntime(hero.runtimeTicks) : "Serie",
        hero.qualityTag
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <>
      {hero && (
        <section class="hero" aria-label="Destacado" data-cooper-region="hero">
          <div class="hero-bg">
            {hero.backdropUrl && <img key={hero.id} src={hero.backdropUrl} alt={hero.name} />}
          </div>
          <div class="hero-scrim-bottom" aria-hidden="true" />
          <div class="hero-scrim-left" aria-hidden="true" />

          <div class="hero-inner">
            <div class="hero-copy">
              <h1 class="hero-title">{hero.name}</h1>
              {heroMeta && <p class="hero-meta tabular-nums">{heroMeta}</p>}
              {hero.overview && <p class="hero-synopsis">{hero.overview}</p>}

              <div class="hero-actions">
                <button
                  class="btn btn-primary"
                  onClick={() => {
                    if (hero.type === "Series") openItem(hero.id);
                    else playResume(hero);
                  }}
                >
                  <IconPlay size={18} />
                  <span>Reproducir</span>
                </button>

                <button class="btn btn-glass hide-mobile" onClick={() => openItem(hero.id)}>
                  Más información
                </button>

                <button
                  class="btn btn-glass btn-circle"
                  onClick={() => toggleHeroFavorite(hero)}
                  aria-label={hero.isFavorite ? "Quitar de Mi lista" : "Añadir a Mi lista"}
                  title={hero.isFavorite ? "En Mi lista" : "Añadir a Mi lista"}
                >
                  {hero.isFavorite ? <IconCheck size={19} /> : <IconPlus size={20} />}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <main class={`page-shell ${hero ? "" : "with-topbar-offset"}`} data-cooper-region="home">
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
            action={
              <button class="rail-action" onClick={() => (activeViewSignal.value = "live")}>
                Ver guía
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
              <button class="rail-action" onClick={() => (activeViewSignal.value = "movies")}>
                Ver todas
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
              <button class="rail-action" onClick={() => (activeViewSignal.value = "series")}>
                Ver todas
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

import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { TICKS_PER_SECOND, ticksToMinutes } from "../../core/api/jellyfin";
import { detailItemIdSignal, playerSessionSignal, pushToast, sessionSignal } from "../../core/state/store";
import type { MediaItem, SeasonGroup } from "../../core/types";
import { IconArrowBack, IconCheck, IconPlay, IconPlus } from "../../ui/icons";

function formatRuntime(ticks?: number): string | null {
  const mins = ticksToMinutes(ticks);
  if (!mins) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

export function DetailModal() {
  const itemId = detailItemIdSignal.value;
  const session = sessionSignal.value;
  const [item, setItem] = useState<MediaItem | null>(null);
  const [seasons, setSeasons] = useState<SeasonGroup[]>([]);
  const [activeSeasonId, setActiveSeasonId] = useState<string | null>(null);
  const [episodes, setEpisodes] = useState<MediaItem[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!itemId || !session) {
      setItem(null);
      return;
    }
    let active = true;
    document.body.style.overflow = "hidden";
    setLoading(true);
    setSeasons([]);
    setEpisodes([]);

    mediaApi
      .getItemDetail(session, itemId)
      .then(async (detail) => {
        if (!active) return;
        setItem(detail);
        setSelectedSourceId(detail.mediaSources?.[0]?.id);
        if (detail.type === "Series") {
          const sList = await mediaApi.getSeasons(session, detail.id);
          if (!active) return;
          setSeasons(sList);
          if (sList[0]) setActiveSeasonId(sList[0].id);
        }
      })
      .catch(() => {
        if (active) pushToast("Error al cargar ficha");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.body.style.overflow = "";
    };
  }, [itemId, session?.userId]);

  useEffect(() => {
    if (!item || item.type !== "Series" || !activeSeasonId || !session) return;
    let active = true;
    mediaApi.getEpisodes(session, item.id, activeSeasonId).then((eps) => {
      if (active) setEpisodes(eps);
    });
    return () => {
      active = false;
    };
  }, [item?.id, activeSeasonId]);

  if (!itemId) return null;

  const close = () => {
    detailItemIdSignal.value = null;
  };

  const handleToggleFav = async () => {
    if (!item || !session) return;
    const next = !item.isFavorite;
    await mediaApi.toggleFavorite(session, item.id, next);
    setItem({ ...item, isFavorite: next });
    pushToast(next ? "Añadido a Mi lista" : "Quitado de Mi lista");
  };

  const playTarget = (target: MediaItem, nextEpisode?: MediaItem | null) => {
    detailItemIdSignal.value = null;
    playerSessionSignal.value = {
      item: target,
      isLive: false,
      mediaSourceId: target.id === item?.id ? selectedSourceId : target.mediaSources?.[0]?.id,
      startPositionSec: target.positionTicks ? Math.floor(target.positionTicks / TICKS_PER_SECOND) : 0,
      nextEpisode: nextEpisode || null
    };
  };

  const metaLine = item
    ? [
        item.year,
        item.type === "Series"
          ? seasons.length > 0
            ? `${seasons.length} ${seasons.length === 1 ? "temporada" : "temporadas"}`
            : "Serie"
          : formatRuntime(item.runtimeTicks),
        item.genres.slice(0, 2).join(", "),
        item.qualityTag
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const firstEp = episodes[0];

  return (
    <div class="detail-sheet" role="dialog" aria-modal="true" data-cooper-region="detail">
      <div class="detail-back-bar">
        <button class="btn btn-glass btn-circle-sm" onClick={close} aria-label="Volver">
          <IconArrowBack size={20} />
        </button>
      </div>

      {loading || !item ? (
        <div style={{ paddingTop: "140px", textAlign: "center", color: "var(--cooper-text-muted)" }}>
          Cargando ficha...
        </div>
      ) : (
        <>
          <section class="detail-hero">
            {item.backdropUrl && (
              <img class="detail-hero-bg" src={item.backdropUrl} alt={item.name} />
            )}
            <div class="hero-scrim-bottom" aria-hidden="true" />
            <div class="hero-scrim-left" aria-hidden="true" />

            <div class="detail-content">
              <div class="detail-copy">
                <h1 class="hero-title">{item.name}</h1>
                {metaLine && <p class="hero-meta tabular-nums">{metaLine}</p>}

                <div class="hero-actions">
                  {item.type === "Series" ? (
                    firstEp && (
                      <button
                        class="btn btn-primary"
                        onClick={() => playTarget(firstEp, episodes[1] || null)}
                      >
                        <IconPlay size={18} />
                        <span>
                          Reproducir T{firstEp.seasonNumber ?? 1} · E{firstEp.episodeNumber ?? 1}
                        </span>
                      </button>
                    )
                  ) : (
                    <button class="btn btn-primary" onClick={() => playTarget(item)}>
                      <IconPlay size={18} />
                      <span>Reproducir</span>
                    </button>
                  )}

                  <button
                    class="btn btn-glass btn-circle"
                    onClick={handleToggleFav}
                    aria-label={item.isFavorite ? "Quitar de Mi lista" : "Añadir a Mi lista"}
                  >
                    {item.isFavorite ? <IconCheck size={19} /> : <IconPlus size={20} />}
                  </button>

                  {item.mediaSources && item.mediaSources.length > 1 && (
                    <div>
                      <label for="cooper-source-select" class="sr-only">
                        Versión de calidad
                      </label>
                      <select
                        id="cooper-source-select"
                        class="select-pill"
                        value={selectedSourceId}
                        onChange={(e) => setSelectedSourceId((e.target as HTMLSelectElement).value)}
                      >
                        {item.mediaSources.map((src) => (
                          <option key={src.id} value={src.id}>
                            {src.name}
                            {src.bitrate ? ` · ${Math.round(src.bitrate / 1_000_000)} Mbps` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {item.overview && (
                  <p class="hero-synopsis" style={{ WebkitLineClamp: 3 }}>
                    {item.overview}
                  </p>
                )}

                {item.cast && item.cast.length > 0 && (
                  <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--cooper-text-muted)" }}>
                    Reparto: {item.cast.join(", ")}
                  </p>
                )}
              </div>
            </div>
          </section>

          {seasons.length > 0 && (
            <section class="detail-episodes" aria-label="Episodios">
              <div class="pill-group" role="tablist" aria-label="Temporadas">
                {seasons.map((s) => (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={s.id === activeSeasonId}
                    class={`pill ${s.id === activeSeasonId ? "active" : ""}`}
                    onClick={() => setActiveSeasonId(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "var(--gutter-lg)" }}>
                {episodes.map((ep, idx) => {
                  const pct = Math.round((ep.progressRatio || 0) * 100);
                  const epMins = ticksToMinutes(ep.runtimeTicks);
                  return (
                    <button
                      key={ep.id}
                      class="episode-item"
                      onClick={() => playTarget(ep, episodes[idx + 1] || null)}
                    >
                      <div class="episode-thumb">
                        {ep.backdropUrl || ep.posterUrl || item.backdropUrl ? (
                          <img
                            src={ep.backdropUrl || ep.posterUrl || item.backdropUrl}
                            alt={ep.name}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <div class="poster-fallback">E{ep.episodeNumber ?? idx + 1}</div>
                        )}
                        {pct > 0 && (
                          <div class="progress-bar progress-bar-abs">
                            <div class="progress-fill-white" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>

                      <div>
                        <div class="episode-head">
                          <h3 class="episode-title">
                            {ep.episodeNumber ?? idx + 1}. {ep.name}
                          </h3>
                          {epMins > 0 && (
                            <span style={{ fontSize: "0.875rem", color: "var(--cooper-text-muted)" }} class="tabular-nums">
                              {epMins} min
                            </span>
                          )}
                        </div>
                        {ep.overview && <p class="episode-overview">{ep.overview}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

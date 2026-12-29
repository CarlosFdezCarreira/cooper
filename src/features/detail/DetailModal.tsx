import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { TICKS_PER_SECOND, ticksToMinutes } from "../../core/api/jellyfin";
import { detailItemIdSignal, playerSessionSignal, pushToast, sessionSignal } from "../../core/state/store";
import type { MediaItem, SeasonGroup } from "../../core/types";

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

  return (
    <div
      class="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div class="modal-panel" role="dialog" aria-modal="true">
        <button class="modal-close" onClick={close} aria-label="Cerrar">
          ✕
        </button>

        {loading || !item ? (
          <div style={{ padding: "56px 24px", textAlign: "center", color: "var(--text-muted)" }}>
            Cargando ficha...
          </div>
        ) : (
          <>
            <div style={{ position: "relative", minHeight: "260px", display: "flex", alignItems: "flex-end", padding: "24px", overflow: "hidden" }}>
              {item.backdropUrl && (
                <img
                  src={item.backdropUrl}
                  alt={item.name}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                />
              )}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(12,16,25,0.2), rgba(12,16,25,0.88) 76%, #0c1019 100%)" }} />
              <div style={{ position: "relative", zIndex: 2 }}>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                  {item.qualityTag && <span class="badge badge-tech">{item.qualityTag}</span>}
                  {item.communityRating && <span class="badge badge-rating">★ {item.communityRating}</span>}
                  {item.year && <span class="badge badge-tech">{item.year}</span>}
                  {item.runtimeTicks && item.type !== "Series" && (
                    <span class="badge badge-tech">{ticksToMinutes(item.runtimeTicks)} min</span>
                  )}
                </div>
                <h2 style={{ margin: 0, fontSize: "clamp(1.5rem, 3vw, 2.2rem)" }}>{item.name}</h2>
              </div>
            </div>

            <div style={{ padding: "8px 24px 28px" }}>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
                {item.type === "Series" ? (
                  episodes[0] && (
                    <button class="btn btn-primary" onClick={() => playTarget(episodes[0], episodes[1] || null)}>
                      ▶ Reproducir E{episodes[0].episodeNumber ?? 1}
                    </button>
                  )
                ) : (
                  <button class="btn btn-primary" onClick={() => playTarget(item)}>
                    ▶ Reproducir
                  </button>
                )}
                <button class="btn btn-glass" onClick={handleToggleFav}>
                  {item.isFavorite ? "✓ En mi lista" : "+ Mi lista"}
                </button>
              </div>

              {item.overview && (
                <p style={{ margin: 0, color: "rgba(226,232,240,0.88)", lineHeight: 1.6 }}>{item.overview}</p>
              )}

              {item.cast && item.cast.length > 0 && (
                <p style={{ margin: "12px 0 0", fontSize: "0.84rem", color: "var(--text-muted)" }}>
                  <strong style={{ color: "var(--text)" }}>Reparto:</strong> {item.cast.join(" · ")}
                </p>
              )}

              {item.mediaSources && item.mediaSources.length > 1 && (
                <div style={{ marginTop: "18px", display: "grid", gap: "8px" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
                    Versiones disponibles ({item.mediaSources.length})
                  </div>
                  {item.mediaSources.map((src) => (
                    <button
                      key={src.id}
                      class="search-row"
                      style={{
                        borderColor: src.id === selectedSourceId ? "var(--accent)" : "var(--border)"
                      }}
                      onClick={() => setSelectedSourceId(src.id)}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{src.name}</div>
                        <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                          {[src.container?.toUpperCase(), src.bitrate ? `${Math.round(src.bitrate / 1_000_000)} Mbps` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </div>
                      <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                        {src.id === selectedSourceId ? "✓ Activa" : "Elegir"}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {seasons.length > 0 && (
                <div style={{ marginTop: "22px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
                    <strong>Episodios</strong>
                    <div class="pill-group">
                      {seasons.map((s) => (
                        <button
                          key={s.id}
                          class={`pill ${s.id === activeSeasonId ? "active" : ""}`}
                          onClick={() => setActiveSeasonId(s.id)}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "grid", gap: "8px" }}>
                    {episodes.map((ep, idx) => (
                      <button
                        key={ep.id}
                        class="search-row"
                        onClick={() => playTarget(ep, episodes[idx + 1] || null)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                            {ep.episodeNumber ?? idx + 1}. {ep.name}
                          </div>
                          {ep.overview && (
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "3px" }}>
                              {ep.overview.slice(0, 140)}
                              {ep.overview.length > 140 ? "…" : ""}
                            </div>
                          )}
                        </div>
                        <span class="badge badge-tech">
                          {ep.runtimeTicks ? `${ticksToMinutes(ep.runtimeTicks)}m` : "▶"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

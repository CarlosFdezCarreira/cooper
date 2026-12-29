import { useEffect, useMemo, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { groupDuplicateChannels } from "../../core/api/jellyfin";
import {
  homeDataSignal,
  liveChannelsSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import { launchPlayback } from "../../core/state/playback";
import type { LiveChannel } from "../../core/types";
import { LiveChannelCard } from "../../ui/components/MediaCard";
import { IconClose, IconGrid, IconList, IconSearch } from "../../ui/icons";

type LiveFilterTab = "favorites" | "epg" | "all";

export function LiveTvView() {
  const session = sessionSignal.value;
  const cached = liveChannelsSignal.value;
  const [loading, setLoading] = useState(cached.length === 0);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LiveFilterTab>("all");
  const [selectedTag, setSelectedTag] = useState<string>("Todas");
  const [dedupe, setDedupe] = useState(true);
  const [compactMode, setCompactMode] = useState(false);
  const [visibleCount, setVisibleCount] = useState(60);

  useEffect(() => {
    if (!session) return;
    let active = true;
    if (liveChannelsSignal.value.length === 0) setLoading(true);
    mediaApi
      .getLiveChannels(session)
      .then((list) => {
        if (!active) return;
        liveChannelsSignal.value = list;
        const hasEpg = list.some((c) => Boolean(c.currentProgram));
        if (hasEpg && list.length > 60) setTab("epg");
      })
      .catch(() => {
        if (active) pushToast("No se pudieron cargar los canales");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.userId]);

  const workingList = useMemo(() => {
    const base = dedupe ? groupDuplicateChannels(cached) : cached;
    return [...base].sort((a, b) => {
      if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1;
      if (Boolean(a.currentProgram) !== Boolean(b.currentProgram)) return a.currentProgram ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    });
  }, [cached, dedupe]);

  const favoritesList = useMemo(
    () => workingList.filter((c) => c.isFavorite),
    [workingList]
  );

  const counts = useMemo(() => {
    let epg = 0;
    for (const c of workingList) {
      if (c.currentProgram) epg++;
    }
    return { all: workingList.length, fav: favoritesList.length, epg, raw: cached.length };
  }, [workingList, favoritesList.length, cached.length]);

  const availableTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of workingList) {
      for (const t of c.tags || []) {
        map.set(t, (map.get(t) || 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [workingList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workingList.filter((c) => {
      if (!q) {
        if (tab === "favorites" && !c.isFavorite) return false;
        if (tab === "epg" && !c.currentProgram) return false;
      }
      if (selectedTag !== "Todas" && !(c.tags || []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.number.toLowerCase().includes(q) ||
        (c.currentProgram?.name || "").toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [workingList, tab, selectedTag, query]);

  useEffect(() => {
    setVisibleCount(60);
  }, [tab, selectedTag, query, dedupe]);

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

  const handleToggleFavorite = async (channel: LiveChannel) => {
    if (!session) return;
    const next = !channel.isFavorite;
    const targetIds = new Set((channel.alternatives || [channel]).map((c) => c.id));
    liveChannelsSignal.value = liveChannelsSignal.value.map((c) =>
      targetIds.has(c.id) ? { ...c, isFavorite: next } : c
    );
    homeDataSignal.value = null;

    try {
      await mediaApi.toggleFavorite(session, channel.id, next);
      pushToast(next ? `${channel.name} guardado en favoritos` : `${channel.name} quitado de favoritos`);
    } catch {
      pushToast("Error al guardar favorito");
    }
  };

  const visibleSlice = filtered.slice(0, visibleCount);
  const showFavoritesBlock = !query.trim() && tab !== "favorites" && favoritesList.length > 0;

  return (
    <main class="page-shell with-topbar-offset" data-cooper-region="live">
      <section aria-label="Filtros de canales" class="live-controls">
        <div class="search-pill">
          <span class="search-pill-icon">
            <IconSearch size={18} />
          </span>
          <input
            type="search"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder="Buscar canal o programa..."
            aria-label="Buscar canal o programa"
          />
          {query && (
            <button class="search-pill-clear" onClick={() => setQuery("")} aria-label="Limpiar búsqueda">
              <IconClose size={16} />
            </button>
          )}
        </div>

        <div class="pill-group">
          <button
            class={`pill ${tab === "favorites" && !query ? "active" : ""}`}
            aria-pressed={tab === "favorites" && !query}
            onClick={() => {
              setQuery("");
              setTab("favorites");
            }}
          >
            Favoritos{counts.fav > 0 ? ` (${counts.fav})` : ""}
          </button>
          <button
            class={`pill ${tab === "epg" && !query ? "active" : ""}`}
            aria-pressed={tab === "epg" && !query}
            onClick={() => {
              setQuery("");
              setTab("epg");
            }}
          >
            Con programación
          </button>
          <button
            class={`pill ${tab === "all" && !query ? "active" : ""}`}
            aria-pressed={tab === "all" && !query}
            onClick={() => {
              setQuery("");
              setTab("all");
            }}
          >
            Todos ({counts.all})
          </button>

          {counts.raw > counts.all && (
            <button
              class={`pill ${dedupe ? "active" : ""}`}
              onClick={() => setDedupe((v) => !v)}
              title="Agrupa señales repetidas bajo el mismo canal"
            >
              {dedupe ? "Agrupados" : "Todas las señales"}
            </button>
          )}

          <div class="view-toggle" role="group" aria-label="Cambiar vista">
            <button
              class={`view-toggle-btn ${!compactMode ? "active" : ""}`}
              aria-pressed={!compactMode}
              aria-label="Vista cuadrícula"
              onClick={() => setCompactMode(false)}
            >
              <IconGrid size={17} />
            </button>
            <button
              class={`view-toggle-btn ${compactMode ? "active" : ""}`}
              aria-pressed={compactMode}
              aria-label="Vista lista compacta"
              onClick={() => setCompactMode(true)}
            >
              <IconList size={17} />
            </button>
          </div>
        </div>
      </section>

      {availableTags.length > 0 && (
        <div class="pill-group" style={{ marginTop: "-24px" }}>
          <button
            class={`pill ${selectedTag === "Todas" ? "active" : ""}`}
            onClick={() => setSelectedTag("Todas")}
          >
            Todas
          </button>
          {availableTags.map((tag) => (
            <button
              key={tag}
              class={`pill ${selectedTag === tag ? "active" : ""}`}
              onClick={() => setSelectedTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div style={{ padding: "56px 0", textAlign: "center", color: "var(--cooper-text-muted)" }}>
          Cargando guía de canales...
        </div>
      ) : counts.raw === 0 ? (
        <div style={{ padding: "40px 24px", borderRadius: "var(--radius-lg)", background: "var(--cooper-surface-low)", border: "1px solid var(--border)", color: "var(--cooper-text-muted)", lineHeight: 1.6 }}>
          <strong style={{ color: "var(--cooper-text)", display: "block", marginBottom: "6px" }}>
            Sin canales de TV en directo todavía
          </strong>
          Configura tu lista M3U y guía XMLTV en <em>Jellyfin → Panel → TV en directo</em> y aparecerán aquí automáticamente.
        </div>
      ) : (
        <>
          {showFavoritesBlock && (
            <section class="rail" aria-label="Canales favoritos">
              <div class="rail-head">
                <h2 class="rail-title">Canales favoritos</h2>
              </div>
              <div class="epg-grid">
                {favoritesList.slice(0, 6).map((ch) => (
                  <LiveChannelCard
                    key={ch.id}
                    channel={ch}
                    onPlay={playChannel}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            </section>
          )}

          <section class="rail" aria-label="Listado de canales">
            <div class="rail-head">
              <h2 class="rail-title">
                {query.trim()
                  ? `Resultados (${filtered.length})`
                  : tab === "favorites"
                    ? "Canales favoritos"
                    : tab === "epg"
                      ? "Con programación ahora"
                      : "Todos los canales"}
              </h2>
            </div>

            {visibleSlice.length === 0 ? (
              <div style={{ padding: "44px 20px", textAlign: "center", color: "var(--cooper-text-muted)" }}>
                {tab === "favorites" && !query
                  ? "Pulsa la estrella en cualquier canal para añadirlo aquí."
                  : `Sin canales que coincidan con "${query || selectedTag}".`}
              </div>
            ) : (
              <>
                <div class={compactMode ? "epg-list" : "epg-grid"}>
                  {visibleSlice.map((ch) => (
                    <LiveChannelCard
                      key={ch.id}
                      channel={ch}
                      compact={compactMode}
                      onPlay={playChannel}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>

                {visibleSlice.length < filtered.length && (
                  <div style={{ textAlign: "center", marginTop: "12px" }}>
                    <button
                      class="btn btn-glass"
                      onClick={() => setVisibleCount((n) => n + 60)}
                    >
                      Mostrar más ({visibleSlice.length} / {filtered.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}

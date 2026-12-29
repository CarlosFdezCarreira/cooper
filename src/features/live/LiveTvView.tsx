import { useEffect, useMemo, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { groupDuplicateChannels } from "../../core/api/jellyfin";
import {
  homeDataSignal,
  liveChannelsSignal,
  playerSessionSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import type { LiveChannel } from "../../core/types";
import { LiveChannelCard } from "../../ui/components/MediaCard";

type LiveFilterTab = "epg" | "favorites" | "all";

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
        const hasFav = list.some((c) => c.isFavorite);
        const hasEpg = list.some((c) => Boolean(c.currentProgram));
        if (hasFav) setTab("favorites");
        else if (hasEpg && list.length > 60) setTab("epg");
      })
      .catch(() => {
        if (active) pushToast("No se pudieron cargar los canales de Live TV");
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

  const counts = useMemo(() => {
    let fav = 0;
    let epg = 0;
    for (const c of workingList) {
      if (c.isFavorite) fav++;
      if (c.currentProgram) epg++;
    }
    return { all: workingList.length, fav, epg, raw: cached.length };
  }, [workingList, cached.length]);

  const availableTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of workingList) {
      for (const t of c.tags || []) {
        map.set(t, (map.get(t) || 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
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
      pushToast(next ? `★ ${channel.name} añadido a favoritos` : `${channel.name} quitado de favoritos`);
    } catch {
      pushToast("Error al guardar favorito en Jellyfin");
    }
  };

  const visibleSlice = filtered.slice(0, visibleCount);

  return (
    <main class="main-content">
      <div class="page-header">
        <div>
          <h1 style={{ margin: 0, display: "flex", alignItems: "center", gap: "10px", fontSize: "clamp(1.6rem, 2.8vw, 2.2rem)" }}>
            <span class="live-dot" style={{ width: "10px", height: "10px" }} />
            TV en directo
          </h1>
          <div style={{ color: "var(--text-muted)", fontSize: "0.86rem", marginTop: "4px" }}>
            {counts.all} canales {dedupe && counts.raw > counts.all ? `(agrupados desde ${counts.raw} señales)` : ""} · marca ★ tus favoritos para tener tu parrilla limpia
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            class={`pill ${dedupe ? "active" : ""}`}
            onClick={() => setDedupe((v) => !v)}
            title="Agrupa canales con el mismo nombre y te deja cambiar de señal dentro del reproductor"
          >
            {dedupe ? "✓ Sin duplicados" : "Ver señales duplicadas"}
          </button>
          <button
            class="pill"
            onClick={() => setCompactMode((v) => !v)}
          >
            {compactMode ? "⊞ Cuadrícula" : "☰ Lista guía"}
          </button>
        </div>
      </div>

      <div class="live-toolbar">
        <div class="live-search-box">
          <span>🔍</span>
          <input
            type="text"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder="Buscar canal (La 1, Antena 3, Teledeporte...) o programa en curso..."
          />
          {query && (
            <button class="btn btn-ghost btn-sm" onClick={() => setQuery("")}>
              ✕
            </button>
          )}
        </div>

        <div class="pill-group">
          <button
            class={`pill ${tab === "favorites" && !query ? "active" : ""}`}
            onClick={() => {
              setQuery("");
              setTab("favorites");
            }}
          >
            ★ Favoritos ({counts.fav})
          </button>
          <button
            class={`pill ${tab === "epg" && !query ? "active" : ""}`}
            onClick={() => {
              setQuery("");
              setTab("epg");
            }}
          >
            Con guía EPG ({counts.epg})
          </button>
          <button
            class={`pill ${tab === "all" && !query ? "active" : ""}`}
            onClick={() => {
              setQuery("");
              setTab("all");
            }}
          >
            Todos ({counts.all})
          </button>
        </div>
      </div>

      {availableTags.length > 0 && (
        <div class="pill-group" style={{ marginBottom: "18px" }}>
          <button
            class={`pill ${selectedTag === "Todas" ? "active" : ""}`}
            onClick={() => setSelectedTag("Todas")}
          >
            Todas las categorías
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
        <div style={{ padding: "48px 0", textAlign: "center", color: "var(--text-muted)" }}>
          Cargando guía de canales...
        </div>
      ) : counts.raw === 0 ? (
        <div style={{ padding: "40px 24px", borderRadius: "16px", border: "1px dashed var(--border)", color: "var(--text-muted)", lineHeight: 1.6 }}>
          <strong style={{ color: "var(--text)", display: "block", marginBottom: "6px" }}>
            Aún no hay canales de Live TV configurados en Jellyfin
          </strong>
          Añade una lista M3U y guía XMLTV en <em>Jellyfin → Panel → TV en directo</em> y aparecerán aquí automáticamente.
        </div>
      ) : visibleSlice.length === 0 ? (
        <div style={{ padding: "40px 24px", borderRadius: "16px", border: "1px dashed var(--border)", textAlign: "center", color: "var(--text-muted)" }}>
          {tab === "favorites" && !query ? (
            <>
              Todavía no has marcado ningún canal con <strong>★</strong>. Pasa a{" "}
              <button class="btn btn-glass btn-sm" onClick={() => setTab(counts.epg > 0 ? "epg" : "all")}>
                {counts.epg > 0 ? "Con guía EPG" : "Todos los canales"}
              </button>{" "}
              o usa el buscador de arriba para marcar tus canales habituales.
            </>
          ) : (
            <>No hay canales que coincidan con "{query || selectedTag}".</>
          )}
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
            <div style={{ textAlign: "center", marginTop: "24px" }}>
              <button
                class="btn btn-glass"
                onClick={() => setVisibleCount((n) => n + 60)}
              >
                Mostrar más canales ({visibleSlice.length} / {filtered.length})
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

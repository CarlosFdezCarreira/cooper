import { useEffect, useRef, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { formatEpgTimeRange, ticksToMinutes } from "../../core/api/jellyfin";
import {
  detailItemIdSignal,
  searchOpenSignal,
  sessionSignal
} from "../../core/state/store";
import { launchPlayback } from "../../core/state/playback";
import type { LiveChannel, SearchResults } from "../../core/types";
import { IconClose, IconSearch } from "../../ui/icons";

export function SearchModal() {
  const open = searchOpenSignal.value;
  const session = sessionSignal.value;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({ movies: [], series: [], channels: [] });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
      setResults({ movies: [], series: [], channels: [] });
    }
  }, [open]);

  useEffect(() => {
    if (!open || !session) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ movies: [], series: [], channels: [] });
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      mediaApi
        .search(session, trimmed, controller.signal)
        .then((res) => setResults(res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, session?.userId]);

  if (!open) return null;

  const close = () => {
    searchOpenSignal.value = false;
  };

  const openDetail = (id: string) => {
    close();
    detailItemIdSignal.value = id;
  };

  const playChannel = (ch: LiveChannel) => {
    close();
    void launchPlayback({
      item: {
        id: ch.id,
        name: ch.name,
        type: "TvChannel",
        genres: ch.tags || [],
        overview: ch.currentProgram?.name
      },
      isLive: true,
      liveChannel: ch
    });
  };

  const total = results.movies.length + results.series.length + results.channels.length;

  return (
    <div
      class="modal-backdrop"
      data-cooper-region="search"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div class="search-dialog" role="dialog" aria-modal="true" aria-label="Buscador unificado">
        <div class="search-header">
          <span style={{ color: "var(--cooper-text-muted)", display: "inline-flex" }}>
            <IconSearch size={22} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder="Buscar películas, series o canales..."
            aria-label="Buscar películas, series o canales"
          />
          <button class="icon-btn" onClick={close} aria-label="Cerrar buscador">
            <IconClose size={20} />
          </button>
        </div>

        {loading && (
          <div style={{ color: "var(--cooper-text-muted)", fontSize: "0.875rem" }}>Buscando...</div>
        )}

        {!loading && query.trim() && total === 0 && (
          <div style={{ color: "var(--cooper-text-muted)", fontSize: "0.9rem" }}>
            Sin resultados para "{query}".
          </div>
        )}

        {results.movies.length > 0 && (
          <section>
            <h2 class="search-group-label">Películas</h2>
            <div class="search-grid">
              {results.movies.map((m) => {
                const mins = ticksToMinutes(m.runtimeTicks);
                return (
                  <button key={m.id} class="search-item" onClick={() => openDetail(m.id)}>
                    {m.posterUrl ? (
                      <img class="search-thumb-poster" src={m.posterUrl} alt={m.name} loading="lazy" />
                    ) : (
                      <div class="search-thumb-poster" />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div class="channel-title">{m.name}</div>
                      <div class="channel-time tabular-nums">
                        {[m.year, mins ? `${Math.floor(mins / 60)}h ${mins % 60}m` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {results.series.length > 0 && (
          <section>
            <h2 class="search-group-label">Series</h2>
            <div class="search-grid">
              {results.series.map((s) => (
                <button key={s.id} class="search-item" onClick={() => openDetail(s.id)}>
                  {s.backdropUrl || s.posterUrl ? (
                    <img
                      class="search-thumb-wide"
                      src={s.backdropUrl || s.posterUrl}
                      alt={s.name}
                      loading="lazy"
                    />
                  ) : (
                    <div class="search-thumb-wide" />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div class="channel-title">{s.name}</div>
                    <div class="channel-time tabular-nums">
                      {[s.year, s.genres[0]].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {results.channels.length > 0 && (
          <section>
            <h2 class="search-group-label">En directo</h2>
            <div style={{ display: "grid", gap: "6px" }}>
              {results.channels.map((ch) => {
                const tr = formatEpgTimeRange(ch.currentProgram?.startDate, ch.currentProgram?.endDate);
                return (
                  <button
                    key={ch.id}
                    class="search-item"
                    style={{ justifyContent: "space-between" }}
                    onClick={() => playChannel(ch)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--gutter-md)", minWidth: 0 }}>
                      <span class="channel-badge">
                        {ch.logoUrl ? (
                          <img src={ch.logoUrl} alt={ch.name} loading="lazy" />
                        ) : (
                          ch.name.slice(0, 2).toUpperCase()
                        )}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div class="channel-title">{ch.name}</div>
                        <div class="channel-time tabular-nums">
                          {[ch.currentProgram?.name || "En directo", tr].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                    </div>
                    <span class="live-dot" aria-label="En directo" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

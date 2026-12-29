import { useEffect, useRef, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import {
  detailItemIdSignal,
  playerSessionSignal,
  searchOpenSignal,
  sessionSignal
} from "../../core/state/store";
import type { LiveChannel, SearchResults } from "../../core/types";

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
    }, 220);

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
    playerSessionSignal.value = {
      item: {
        id: ch.id,
        name: ch.name,
        type: "TvChannel",
        genres: ch.tags || [],
        overview: ch.currentProgram?.name
      },
      isLive: true,
      liveChannel: ch
    };
  };

  const total = results.movies.length + results.series.length + results.channels.length;

  return (
    <div
      class="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div class="modal-panel" style={{ maxWidth: "740px", padding: "20px" }} role="dialog" aria-modal="true">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", borderRadius: "12px", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-hover)" }}>
          <span>🔍</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder="Buscar películas, series, plugins o canales..."
            style={{ width: "100%", background: "none", border: "none", outline: "none", fontSize: "1rem" }}
          />
          <button class="btn btn-ghost btn-sm" onClick={close}>
            Esc
          </button>
        </div>

        {loading && (
          <div style={{ padding: "22px 6px", color: "var(--text-muted)", fontSize: "0.88rem" }}>
            Buscando en Jellyfin...
          </div>
        )}

        {!loading && query.trim() && total === 0 && (
          <div style={{ padding: "26px 6px", color: "var(--text-dim)", fontSize: "0.9rem" }}>
            Sin resultados para "{query}".
          </div>
        )}

        {results.movies.length > 0 && (
          <div style={{ marginTop: "16px", display: "grid", gap: "6px" }}>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
              Películas ({results.movies.length})
            </div>
            {results.movies.map((m) => (
              <button key={m.id} class="search-row" onClick={() => openDetail(m.id)}>
                <div>
                  <div style={{ fontWeight: 600 }}>{m.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {[m.year, m.genres[0], m.qualityTag].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {m.communityRating && <span class="badge badge-rating">★ {m.communityRating}</span>}
              </button>
            ))}
          </div>
        )}

        {results.series.length > 0 && (
          <div style={{ marginTop: "16px", display: "grid", gap: "6px" }}>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
              Series ({results.series.length})
            </div>
            {results.series.map((s) => (
              <button key={s.id} class="search-row" onClick={() => openDetail(s.id)}>
                <div>
                  <div style={{ fontWeight: 600 }}>{s.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {[s.year, s.genres[0]].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {s.communityRating && <span class="badge badge-rating">★ {s.communityRating}</span>}
              </button>
            ))}
          </div>
        )}

        {results.channels.length > 0 && (
          <div style={{ marginTop: "16px", display: "grid", gap: "6px" }}>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
              TV en directo ({results.channels.length})
            </div>
            {results.channels.map((ch) => (
              <button key={ch.id} class="search-row" onClick={() => playChannel(ch)}>
                <div>
                  <div style={{ fontWeight: 600 }}>{ch.number} · {ch.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {ch.currentProgram?.name || "En directo"}
                  </div>
                </div>
                <span class="badge badge-live">● LIVE</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

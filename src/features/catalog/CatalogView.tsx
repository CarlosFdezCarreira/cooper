import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { detailItemIdSignal, sessionSignal } from "../../core/state/store";
import type { MediaItem } from "../../core/types";
import { PosterCard } from "../../ui/components/MediaCard";

export function CatalogView({ kind }: { kind: "movies" | "series" | "favorites" }) {
  const session = sessionSignal.value;
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<"recent" | "rating" | "name">("recent");
  const [loading, setLoading] = useState(true);

  const load = async (offset: number, append: boolean) => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await mediaApi.getCatalog(session, kind, {
        sortBy,
        startIndex: offset,
        limit: 36
      });
      setItems((prev) => (append ? [...prev, ...res.items] : res.items));
      setTotal(res.totalCount);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(0, false);
  }, [kind, sortBy, session?.userId]);

  const title = kind === "movies" ? "Películas" : kind === "series" ? "Series" : "Mi lista";

  return (
    <main class="page-shell with-topbar-offset" data-cooper-region="catalog">
      <div class="live-controls">
        <div>
          <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "clamp(1.6rem, 2.8vw, 2rem)", fontWeight: 700 }}>
            {title}
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--cooper-text-muted)" }}>
            {total} títulos
          </p>
        </div>

        <div class="pill-group">
          {(
            [
              ["recent", "Recientes"],
              ["rating", "Mejor valoradas"],
              ["name", "A–Z"]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              class={`pill ${sortBy === id ? "active" : ""}`}
              onClick={() => setSortBy(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div style={{ padding: "56px 0", textAlign: "center", color: "var(--cooper-text-muted)" }}>
          Cargando...
        </div>
      ) : items.length === 0 ? (
        <div style={{ padding: "56px 20px", textAlign: "center", color: "var(--cooper-text-muted)" }}>
          No hay elementos todavía en esta sección.
        </div>
      ) : (
        <>
          <div class="catalog-grid">
            {items.map((item) => (
              <PosterCard
                key={item.id}
                item={item}
                onOpen={(id) => (detailItemIdSignal.value = id)}
              />
            ))}
          </div>

          {items.length < total && (
            <div style={{ textAlign: "center" }}>
              <button
                class="btn btn-glass"
                disabled={loading}
                onClick={() => load(items.length, true)}
              >
                {loading ? "Cargando..." : `Cargar más (${items.length}/${total})`}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

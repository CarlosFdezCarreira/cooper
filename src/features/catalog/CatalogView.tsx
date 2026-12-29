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
    <main class="main-content">
      <div class="page-header">
        <div>
          <h1 style={{ margin: 0, fontSize: "clamp(1.6rem, 2.8vw, 2.2rem)" }}>{title}</h1>
          <div style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "4px" }}>
            {total} títulos disponibles
          </div>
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
        <div style={{ padding: "48px 0", textAlign: "center", color: "var(--text-muted)" }}>
          Cargando...
        </div>
      ) : items.length === 0 ? (
        <div style={{ padding: "48px 20px", textAlign: "center", color: "var(--text-muted)", border: "1px dashed var(--border)", borderRadius: "16px" }}>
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
            <div style={{ textAlign: "center", marginTop: "28px" }}>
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

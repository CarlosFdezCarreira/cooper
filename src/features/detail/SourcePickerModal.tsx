import { useMemo, useState } from "preact/hooks";
import type { ParsedMediaSource } from "../../core/mediaSources";
import { IconCheck, IconClose, IconPlay, IconSearch } from "../../ui/icons";

export function SourcePickerModal({
  open,
  sources,
  selectedId,
  onSelect,
  onPlayNow,
  onClose
}: {
  open: boolean;
  sources: ParsedMediaSource[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onPlayNow: (id: string) => void;
  onClose: () => void;
}) {
  const [resFilter, setResFilter] = useState<string>("Todas");
  const [langFilter, setLangFilter] = useState<string>("Todos");
  const [query, setQuery] = useState("");
  const [showRaw, setShowRaw] = useState(false);

  const localSources = useMemo(
    () => sources.filter((s) => s.origin === "local"),
    [sources]
  );

  const remoteSources = useMemo(
    () => sources.filter((s) => s.origin === "remote"),
    [sources]
  );

  const availableResolutions = useMemo(() => {
    const order = ["4K", "1080p", "720p", "SD"];
    const set = new Set(remoteSources.map((s) => s.resolution));
    return order.filter((r) => set.has(r));
  }, [remoteSources]);

  const availableLanguages = useMemo(() => {
    const priority = ["Español", "English", "Multi", "Dual", "Latino"];
    const set = new Set<string>();
    for (const s of remoteSources) {
      for (const l of s.languages) set.add(l);
    }
    return priority.filter((l) => set.has(l));
  }, [remoteSources]);

  const filteredRemote = useMemo(() => {
    const q = query.trim().toLowerCase();
    return remoteSources.filter((s) => {
      if (resFilter !== "Todas" && s.resolution !== resFilter) return false;
      if (langFilter !== "Todos" && !s.languages.includes(langFilter)) return false;
      if (q && !s.searchBlob.includes(q)) return false;
      return true;
    });
  }, [remoteSources, resFilter, langFilter, query]);

  if (!open) return null;

  const renderSourceRow = (item: ParsedMediaSource) => {
    const active = item.source.id === selectedId;
    const isLocal = item.origin === "local";
    const techChips = [
      item.resolution,
      ...item.hdr,
      item.format,
      item.codec,
      ...item.audio
    ].filter(Boolean);

    return (
      <div
        key={item.source.id}
        class={`source-row ${active ? "active" : ""} ${isLocal ? "local" : ""}`}
      >
        <button
          class="source-row-main"
          onClick={() => {
            onSelect(item.source.id);
            onClose();
          }}
        >
          <div class="source-row-top">
            <span class={`source-origin-dot ${isLocal ? "local" : "remote"}`} />
            <strong class="source-res">{item.resolution}</strong>
            {item.hdr.length > 0 && (
              <span class="source-tag accent">{item.hdr.join(" · ")}</span>
            )}
            {item.format && <span class="source-tag">{item.format}</span>}
            {item.audio.length > 0 && (
              <span class="source-tag">{item.audio.slice(0, 2).join(" · ")}</span>
            )}
            {item.codec && <span class="source-tag muted">{item.codec}</span>}
          </div>

          <div class="source-row-sub">
            <span>
              {isLocal
                ? "Archivo local en tu servidor"
                : `${item.cached ? "⚡ " : ""}${item.provider}`}
            </span>
            {item.languages.length > 0 && (
              <span>· {item.languages.join(", ")}</span>
            )}
            {showRaw && (
              <span class="source-raw-name" title={item.source.name}>
                · {item.source.name}
              </span>
            )}
          </div>

          {!isLocal && techChips.length === 0 && (
            <div class="source-row-sub">{item.source.name}</div>
          )}
        </button>

        <div class="source-row-right">
          <div class="source-size tabular-nums">
            {item.sizeLabel && <strong>{item.sizeLabel}</strong>}
            {item.bitrateLabel && <span>{item.bitrateLabel}</span>}
          </div>

          <button
            class="icon-btn"
            style={{ width: "34px", height: "34px" }}
            onClick={() => onPlayNow(item.source.id)}
            title="Reproducir esta versión"
            aria-label="Reproducir esta versión"
          >
            <IconPlay size={16} />
          </button>

          {active && (
            <span style={{ color: "var(--cooper-accent)", display: "inline-flex" }}>
              <IconCheck size={18} />
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      class="modal-backdrop"
      style={{ zIndex: 95 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="search-dialog source-dialog" role="dialog" aria-modal="true" aria-label="Seleccionar fuente">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.25rem", fontWeight: 600 }}>
              Elegir versión y fuente
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "0.8rem", color: "var(--cooper-text-muted)" }}>
              {localSources.length > 0
                ? `${localSources.length} en tu biblioteca · ${remoteSources.length} enlaces externos`
                : `${remoteSources.length} enlaces disponibles`}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              class={`pill ${showRaw ? "active" : ""}`}
              onClick={() => setShowRaw((v) => !v)}
              title="Mostrar nombre técnico original"
            >
              Detalle técnico
            </button>
            <button class="icon-btn" onClick={onClose} aria-label="Cerrar selector">
              <IconClose size={20} />
            </button>
          </div>
        </div>

        {/* Local library section pinned at top */}
        {localSources.length > 0 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div class="source-section-head">
              <span class="source-origin-dot local" />
              <span>En tu biblioteca ({localSources.length})</span>
            </div>
            <div class="source-list">
              {localSources.map(renderSourceRow)}
            </div>
          </section>
        )}

        {/* Remote / plugin links section with instant filters */}
        {remoteSources.length > 0 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div class="source-section-head">
              <span class="source-origin-dot remote" />
              <span>Otros enlaces / Streams externos ({filteredRemote.length})</span>
            </div>

            {remoteSources.length > 4 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div class="search-pill" style={{ maxWidth: "100%" }}>
                  <span class="search-pill-icon">
                    <IconSearch size={17} />
                  </span>
                  <input
                    type="search"
                    value={query}
                    onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
                    placeholder="Filtrar por idioma, resolución, proveedor, tamaño..."
                  />
                  {query && (
                    <button class="search-pill-clear" onClick={() => setQuery("")} aria-label="Limpiar">
                      <IconClose size={15} />
                    </button>
                  )}
                </div>

                <div class="pill-group">
                  {availableResolutions.length > 1 && (
                    <>
                      <button
                        class={`pill ${resFilter === "Todas" ? "active" : ""}`}
                        onClick={() => setResFilter("Todas")}
                      >
                        Todas
                      </button>
                      {availableResolutions.map((r) => (
                        <button
                          key={r}
                          class={`pill ${resFilter === r ? "active" : ""}`}
                          onClick={() => setResFilter(r)}
                        >
                          {r}
                        </button>
                      ))}
                    </>
                  )}

                  {availableLanguages.length > 0 && (
                    <>
                      <button
                        class={`pill ${langFilter === "Todos" ? "active" : ""}`}
                        onClick={() => setLangFilter("Todos")}
                      >
                        Idiomas
                      </button>
                      {availableLanguages.map((lang) => (
                        <button
                          key={lang}
                          class={`pill ${langFilter === lang ? "active" : ""}`}
                          onClick={() => setLangFilter(lang)}
                        >
                          {lang}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            <div class="source-list">
              {filteredRemote.length === 0 ? (
                <div style={{ padding: "24px", textAlign: "center", color: "var(--cooper-text-muted)", fontSize: "0.875rem" }}>
                  No hay enlaces con esos filtros.
                </div>
              ) : (
                filteredRemote.slice(0, 60).map(renderSourceRow)
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

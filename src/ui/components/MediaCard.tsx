import { formatEpgTimeRange, ticksToMinutes } from "../../core/api/jellyfin";
import type { LiveChannel, MediaItem } from "../../core/types";

export function PosterCard({
  item,
  onOpen
}: {
  item: MediaItem;
  onOpen: (id: string) => void;
}) {
  const mins = ticksToMinutes(item.runtimeTicks);
  return (
    <button class="card-poster" onClick={() => onOpen(item.id)}>
      <div class="poster-box">
        {item.posterUrl ? (
          <img src={item.posterUrl} alt={item.name} loading="lazy" decoding="async" />
        ) : (
          <div class="poster-fallback">{item.name}</div>
        )}
        <div class="card-top-badges">
          {item.qualityTag ? <span class="badge badge-tech">{item.qualityTag}</span> : <span />}
          {item.communityRating ? <span class="badge badge-rating">★ {item.communityRating}</span> : null}
        </div>
      </div>
      <div class="card-title">{item.name}</div>
      <div class="card-sub">
        {[item.year, item.genres[0], item.type === "Series" ? "Serie" : mins ? `${mins}m` : null]
          .filter(Boolean)
          .join(" · ")}
      </div>
    </button>
  );
}

export function ResumeCard({
  item,
  onPlay
}: {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
}) {
  const pct = Math.round((item.progressRatio || 0) * 100);
  const title = item.seriesName || item.name;
  const sub =
    item.type === "Episode" && item.seasonNumber !== undefined && item.episodeNumber !== undefined
      ? `T${item.seasonNumber} · E${item.episodeNumber} — ${item.name}`
      : item.qualityTag || `${pct}% visto`;

  return (
    <button class="card-wide" onClick={() => onPlay(item)}>
      <div class="wide-box">
        {item.backdropUrl ? (
          <img src={item.backdropUrl} alt={title} loading="lazy" decoding="async" />
        ) : (
          <div class="poster-fallback">{title}</div>
        )}
        <div class="wide-scrim" />
        <div class="wide-meta">
          <div style={{ fontWeight: 700, fontSize: "0.94rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </div>
          <div style={{ fontSize: "0.76rem", color: "rgba(226,232,240,0.78)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {sub}
          </div>
          <div class="progress-track">
            <div class="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </button>
  );
}

export function LiveChannelCard({
  channel,
  onPlay,
  onToggleFavorite,
  compact = false
}: {
  channel: LiveChannel;
  onPlay: (channel: LiveChannel) => void;
  onToggleFavorite?: (channel: LiveChannel) => void;
  compact?: boolean;
}) {
  const pct = Math.round(channel.progressRatio * 100);
  const timeRange = formatEpgTimeRange(
    channel.currentProgram?.startDate,
    channel.currentProgram?.endDate
  );
  const altCount = channel.alternatives?.length || 0;

  if (compact) {
    return (
      <div class="live-list-row">
        <button class="live-list-main" onClick={() => onPlay(channel)}>
          <div class="live-logo-wrap">
            {channel.logoUrl ? (
              <img src={channel.logoUrl} alt={channel.name} loading="lazy" decoding="async" />
            ) : (
              <span class="badge badge-tech">{channel.number}</span>
            )}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "0.92rem" }}>{channel.name}</strong>
              {altCount > 1 && <span class="badge badge-tech">{altCount} señales</span>}
              {channel.tags?.[0] && <span class="badge badge-tech">{channel.tags[0]}</span>}
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {channel.currentProgram?.name || "Sin guía EPG"}
              {timeRange ? ` · ${timeRange}` : ""}
            </div>
            {channel.currentProgram && (
              <div class="progress-track" style={{ maxWidth: "280px" }}>
                <div class="progress-fill live" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
          <span class="badge badge-live">▶ LIVE</span>
        </button>
        {onToggleFavorite && (
          <button
            class={`fav-star-btn ${channel.isFavorite ? "active" : ""}`}
            onClick={() => onToggleFavorite(channel)}
            title={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            aria-label={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
          >
            {channel.isFavorite ? "★" : "☆"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div class="card-live">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px" }}>
        <button
          style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0, flex: 1, textAlign: "left" }}
          onClick={() => onPlay(channel)}
        >
          <div class="live-logo-wrap">
            {channel.logoUrl ? (
              <img src={channel.logoUrl} alt={channel.name} loading="lazy" decoding="async" />
            ) : (
              <span class="badge badge-tech">{channel.number}</span>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: "0.9rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {channel.name}
            </div>
            <div style={{ fontSize: "0.73rem", color: "var(--text-dim)", display: "flex", gap: "6px", alignItems: "center" }}>
              <span>{channel.tags?.[0] || `Canal ${channel.number}`}</span>
              {altCount > 1 && <span>· {altCount} señales</span>}
            </div>
          </div>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
          {onToggleFavorite && (
            <button
              class={`fav-star-btn ${channel.isFavorite ? "active" : ""}`}
              onClick={() => onToggleFavorite(channel)}
              title={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
              aria-label={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            >
              {channel.isFavorite ? "★" : "☆"}
            </button>
          )}
          <span class="badge badge-live">● LIVE</span>
        </div>
      </div>

      <button style={{ width: "100%", textAlign: "left" }} onClick={() => onPlay(channel)}>
        <div style={{ fontWeight: 600, fontSize: "0.86rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {channel.currentProgram?.name || "Emisión en directo"}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.73rem", color: "var(--text-muted)", marginTop: "4px" }}>
          <span>{timeRange || "Sin programación EPG"}</span>
          {channel.currentProgram && <span>{pct}%</span>}
        </div>
        <div class="progress-track">
          <div class="progress-fill live" style={{ width: `${channel.currentProgram ? pct : 100}%`, opacity: channel.currentProgram ? 1 : 0.25 }} />
        </div>
      </button>
    </div>
  );
}

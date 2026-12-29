import { ticksToMinutes } from "../../core/api/jellyfin";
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
  onPlay
}: {
  channel: LiveChannel;
  onPlay: (channel: LiveChannel) => void;
}) {
  const pct = Math.round(channel.progressRatio * 100);
  return (
    <button class="card-live" onClick={() => onPlay(channel)}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          {channel.logoUrl ? (
            <img
              src={channel.logoUrl}
              alt={channel.name}
              loading="lazy"
              decoding="async"
              style={{ width: "42px", height: "28px", objectFit: "contain", borderRadius: "6px", background: "rgba(255,255,255,0.06)", padding: "2px" }}
            />
          ) : (
            <span class="badge badge-tech">{channel.number}</span>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {channel.name}
            </div>
            <div style={{ fontSize: "0.73rem", color: "var(--text-dim)" }}>Canal {channel.number}</div>
          </div>
        </div>
        <span class="badge badge-live">● LIVE</span>
      </div>
      <div style={{ fontWeight: 600, fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {channel.currentProgram?.name || "Emisión en directo"}
      </div>
      <div class="progress-track">
        <div class="progress-fill live" style={{ width: `${pct}%` }} />
      </div>
    </button>
  );
}

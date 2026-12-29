import { formatEpgTimeRange } from "../../core/api/jellyfin";
import type { LiveChannel, MediaItem } from "../../core/types";
import { IconPlay, IconStar } from "../icons";

function channelInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0] || ""}${words[1][0] || ""}`.toUpperCase();
  }
  return name.slice(0, 3).toUpperCase();
}

export function PosterCard({
  item,
  onOpen
}: {
  item: MediaItem;
  onOpen: (id: string) => void;
}) {
  return (
    <button
      class="poster-card"
      data-cooper-card="poster"
      onClick={() => onOpen(item.id)}
      aria-label={item.name}
    >
      <div class="poster-frame">
        {item.posterUrl ? (
          <img src={item.posterUrl} alt={item.name} loading="lazy" decoding="async" />
        ) : (
          <div class="poster-fallback">{item.name}</div>
        )}
        <div class="poster-hover-overlay">
          <span class="poster-hover-title">{item.name}</span>
          <span class="play-orb" aria-hidden="true">
            <IconPlay size={18} />
          </span>
        </div>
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
  const caption =
    item.type === "Episode" && item.seasonNumber !== undefined && item.episodeNumber !== undefined
      ? `${title} · T${item.seasonNumber} E${item.episodeNumber}`
      : title;

  return (
    <button
      class="resume-card"
      data-cooper-card="resume"
      onClick={() => onPlay(item)}
    >
      <div class="resume-frame">
        {item.backdropUrl ? (
          <img src={item.backdropUrl} alt={caption} loading="lazy" decoding="async" />
        ) : (
          <div class="poster-fallback">{title}</div>
        )}
        <div class="progress-bar progress-bar-abs">
          <div class="progress-fill-white" style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
      </div>
      <span class="resume-caption">{caption}</span>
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
      <div class="live-list-row" data-cooper-card="live-row">
        <button class="live-list-main" onClick={() => onPlay(channel)}>
          <span class="channel-badge">
            {channel.logoUrl ? (
              <img src={channel.logoUrl} alt={channel.name} loading="lazy" decoding="async" />
            ) : (
              channelInitials(channel.name)
            )}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h3 class="channel-title">{channel.name}</h3>
              {altCount > 1 && (
                <span style={{ fontSize: "0.72rem", color: "var(--cooper-text-muted)" }}>
                  · {altCount} señales
                </span>
              )}
            </div>
            <p class="channel-time" style={{ margin: "2px 0 0" }}>
              {channel.currentProgram?.name || "Emisión continua"}
              {timeRange ? ` · ${timeRange}` : ""}
            </p>
          </div>
          <span class="live-dot" aria-label="En directo" />
        </button>

        {onToggleFavorite && (
          <button
            class={`star-btn ${channel.isFavorite ? "active" : ""}`}
            onClick={() => onToggleFavorite(channel)}
            title={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            aria-label={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
          >
            <IconStar size={19} filled={Boolean(channel.isFavorite)} />
          </button>
        )}
      </div>
    );
  }

  return (
    <article class="live-card" data-cooper-card="live">
      <div class="live-card-head">
        <button class="live-card-brand" onClick={() => onPlay(channel)}>
          <span class="channel-badge">
            {channel.logoUrl ? (
              <img src={channel.logoUrl} alt={channel.name} loading="lazy" decoding="async" />
            ) : (
              channelInitials(channel.name)
            )}
          </span>
          <h3 class="channel-title">{channel.name}</h3>
        </button>

        {onToggleFavorite ? (
          <button
            class={`star-btn ${channel.isFavorite ? "active" : ""}`}
            onClick={() => onToggleFavorite(channel)}
            title={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            aria-label={channel.isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
          >
            <IconStar size={19} filled={Boolean(channel.isFavorite)} />
          </button>
        ) : (
          <span class="live-dot" aria-label="En directo" />
        )}
      </div>

      <button style={{ width: "100%", textAlign: "left" }} onClick={() => onPlay(channel)}>
        <p class="channel-program">{channel.currentProgram?.name || "Emisión continua"}</p>
        <p class="channel-time tabular-nums">
          {timeRange || (altCount > 1 ? `${altCount} señales disponibles` : "En directo")}
        </p>
      </button>

      <div class="progress-bar rounded">
        <div
          class="progress-fill-live"
          style={{
            width: `${channel.currentProgram ? Math.max(4, pct) : 35}%`,
            opacity: channel.currentProgram ? 1 : 0.45
          }}
        />
      </div>
    </article>
  );
}

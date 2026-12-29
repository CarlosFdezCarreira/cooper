import { useEffect, useState } from "preact/hooks";
import { mediaApi } from "../../core/api";
import { playerSessionSignal, sessionSignal } from "../../core/state/store";
import type { LiveChannel } from "../../core/types";
import { LiveChannelCard } from "../../ui/components/MediaCard";

export function LiveTvView() {
  const session = sessionSignal.value;
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    mediaApi
      .getLiveChannels(session)
      .then((list) => {
        if (active) setChannels(list);
      })
      .catch(() => {
        if (active) setChannels([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.userId]);

  const playChannel = (channel: LiveChannel) => {
    playerSessionSignal.value = {
      item: {
        id: channel.id,
        name: `${channel.number} · ${channel.name}`,
        type: "TvChannel",
        genres: [],
        overview: channel.currentProgram?.name
      },
      isLive: true
    };
  };

  return (
    <main class="main-content">
      <div class="page-header">
        <div>
          <h1 style={{ margin: 0, display: "flex", alignItems: "center", gap: "10px", fontSize: "clamp(1.6rem, 2.8vw, 2.2rem)" }}>
            <span class="live-dot" style={{ width: "10px", height: "10px" }} />
            TV en directo
          </h1>
          <div style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "4px" }}>
            Canales y guía EPG servidos directamente desde tu motor Jellyfin
          </div>
        </div>
        <span class="badge badge-tech">{channels.length} canales</span>
      </div>

      {loading ? (
        <div style={{ padding: "48px 0", textAlign: "center", color: "var(--text-muted)" }}>
          Cargando guía de canales...
        </div>
      ) : channels.length === 0 ? (
        <div style={{ padding: "40px 24px", borderRadius: "16px", border: "1px dashed var(--border)", color: "var(--text-muted)", lineHeight: 1.6 }}>
          <strong style={{ color: "var(--text)", display: "block", marginBottom: "6px" }}>
            Aún no hay canales de Live TV configurados en Jellyfin
          </strong>
          Añade una lista M3U (directa o vía Threadfin/Dispatcharr) y una guía XMLTV en{" "}
          <em>Jellyfin → Panel → Live TV</em> y aparecerán aquí automáticamente.
        </div>
      ) : (
        <div class="epg-grid">
          {channels.map((ch) => (
            <LiveChannelCard key={ch.id} channel={ch} onPlay={playChannel} />
          ))}
        </div>
      )}
    </main>
  );
}

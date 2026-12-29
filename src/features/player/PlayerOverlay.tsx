import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type HlsType from "hls.js";
import { mediaApi } from "../../core/api";
import { groupDuplicateChannels } from "../../core/api/jellyfin";
import {
  homeDataSignal,
  liveChannelsSignal,
  playerSessionSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import type { LiveChannel, MediaSourceInfo } from "../../core/types";

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const BITRATE_OPTIONS = [
  { label: "Auto / Original", value: 0 },
  { label: "1080p · 12 Mbps", value: 12_000_000 },
  { label: "720p · 6 Mbps", value: 6_000_000 },
  { label: "Móvil · 3 Mbps", value: 3_000_000 }
];

export function PlayerOverlay() {
  const active = playerSessionSignal.value;
  const session = sessionSignal.value;
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<HlsType | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const playSessionIdRef = useRef<string>("");

  const [hudHidden, setHudHidden] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mediaSource, setMediaSource] = useState<MediaSourceInfo | null>(null);
  const [audioIndex, setAudioIndex] = useState<number | undefined>(undefined);
  const [subtitleIndex, setSubtitleIndex] = useState<number | null>(null);
  const [maxBitrate, setMaxBitrate] = useState<number>(0);
  const [popover, setPopover] = useState<"tracks" | "quality" | null>(null);
  const [zapperOpen, setZapperOpen] = useState(false);
  const [zapperQuery, setZapperQuery] = useState("");

  useEffect(() => {
    if (!active?.isLive || !session || liveChannelsSignal.value.length > 0) return;
    mediaApi
      .getLiveChannels(session)
      .then((list) => {
        liveChannelsSignal.value = list;
      })
      .catch(() => {});
  }, [active?.isLive, session?.userId]);

  const zapperChannels = useMemo(() => {
    const grouped = groupDuplicateChannels(liveChannelsSignal.value).sort((a, b) => {
      if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1;
      if (Boolean(a.currentProgram) !== Boolean(b.currentProgram)) return a.currentProgram ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    });
    const q = zapperQuery.trim().toLowerCase();
    if (!q) return grouped.slice(0, 60);
    return grouped
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.currentProgram?.name || "").toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [liveChannelsSignal.value, zapperQuery]);

  const switchLiveChannel = (channel: LiveChannel, overrideId?: string) => {
    setZapperOpen(false);
    playerSessionSignal.value = {
      item: {
        id: overrideId || channel.id,
        name: channel.name,
        type: "TvChannel",
        genres: channel.tags || [],
        overview: channel.currentProgram?.name
      },
      isLive: true,
      liveChannel: channel
    };
  };

  const resetHud = () => {
    setHudHidden(false);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => {
      setHudHidden(true);
    }, 3200);
  };

  useEffect(() => {
    if (!active || !session) return;
    document.body.style.overflow = "hidden";
    resetHud();

    return () => {
      document.body.style.overflow = "";
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    };
  }, [active?.item.id]);

  useEffect(() => {
    if (!active || !session) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const startPlayback = async () => {
      try {
        const info = await mediaApi.getPlaybackInfo(session, active.item.id, {
          mediaSourceId: active.mediaSourceId,
          audioStreamIndex: audioIndex,
          maxBitrate: maxBitrate || undefined
        });
        if (cancelled) return;

        playSessionIdRef.current = info.playSessionId;
        setMediaSource(info.mediaSource);

        const video = videoRef.current;
        if (!video) return;

        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }

        const seekStart = active.isLive ? 0 : currentTime > 5 ? currentTime : active.startPositionSec || 0;

        if (info.isHls && video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = info.streamUrl;
          if (seekStart > 0) video.currentTime = seekStart;
          await video.play().catch(() => {});
        } else if (info.isHls) {
          const { default: Hls } = await import("hls.js");
          if (cancelled) return;
          if (Hls.isSupported()) {
            const hls = new Hls({
              enableWorker: true,
              startPosition: seekStart > 0 ? seekStart : -1
            });
            hlsRef.current = hls;
            hls.loadSource(info.streamUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              video.play().catch(() => {});
            });
            hls.on(Hls.Events.ERROR, (_, data) => {
              if (data.fatal) {
                setErrorMsg("Error de reproducción HLS en el stream.");
              }
            });
          } else {
            setErrorMsg("Este navegador no soporta HLS.");
          }
        } else {
          video.src = info.streamUrl;
          if (seekStart > 0) video.currentTime = seekStart;
          await video.play().catch(() => {});
        }

        if (!active.isLive) {
          mediaApi.reportPlayback(session, "start", {
            itemId: active.item.id,
            mediaSourceId: info.mediaSource?.id,
            playSessionId: info.playSessionId,
            positionSec: seekStart
          });
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "No se pudo iniciar la reproducción");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    startPlayback();

    const progressTimer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || active.isLive) return;
      mediaApi.reportPlayback(session, "progress", {
        itemId: active.item.id,
        mediaSourceId: active.mediaSourceId,
        playSessionId: playSessionIdRef.current,
        positionSec: video.currentTime,
        isPaused: video.paused
      });
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(progressTimer);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [active?.item.id, active?.mediaSourceId, audioIndex, maxBitrate]);

  const closePlayer = () => {
    const video = videoRef.current;
    if (active && session && video && !active.isLive) {
      mediaApi.reportPlayback(session, "stop", {
        itemId: active.item.id,
        mediaSourceId: mediaSource?.id || active.mediaSourceId,
        playSessionId: playSessionIdRef.current,
        positionSec: video.currentTime
      });
      // Invalidate Home cache so Continue Watching refreshes cleanly
      homeDataSignal.value = null;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    playerSessionSignal.value = null;
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      if (e.key === "Escape") {
        closePlayer();
      } else if (e.key === " " || e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
        resetHud();
      } else if (e.key === "ArrowLeft" && !active.isLive) {
        e.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 10);
        resetHud();
      } else if (e.key === "ArrowRight" && !active.isLive) {
        e.preventDefault();
        video.currentTime = Math.min(video.duration || video.currentTime + 10, video.currentTime + 10);
        resetHud();
      } else if (e.key.toLowerCase() === "f") {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else overlayRef.current?.requestFullscreen?.().catch(() => {});
      } else if (e.key.toLowerCase() === "m") {
        video.muted = !video.muted;
        setMuted(video.muted);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, mediaSource?.id]);

  if (!active || !session) return null;

  const audioStreams = (mediaSource?.streams || []).filter((s) => s.type === "Audio");
  const subtitleStreams = (mediaSource?.streams || []).filter(
    (s) => s.type === "Subtitle" && s.isTextSubtitleStream !== false
  );

  const activeSubUrl =
    subtitleIndex !== null && !session.isDemo && mediaSource
      ? mediaApi.buildSubtitleUrl(session, active.item.id, mediaSource.id, subtitleIndex)
      : null;

  return (
    <div
      ref={overlayRef}
      class={`player-overlay ${hudHidden && !popover && !zapperOpen ? "hud-hidden" : ""}`}
      onMouseMove={resetHud}
    >
      <video
        ref={videoRef}
        class="player-video"
        playsInline
        crossOrigin="anonymous"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
        onLoadedMetadata={(e) => setDuration((e.target as HTMLVideoElement).duration)}
        onClick={() => {
          const v = videoRef.current;
          if (!v) return;
          if (v.paused) v.play().catch(() => {});
          else v.pause();
          resetHud();
        }}
      >
        {activeSubUrl && (
          <track key={activeSubUrl} kind="subtitles" src={activeSubUrl} default />
        )}
      </video>

      {(loading || errorMsg) && (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", zIndex: 8 }}>
          <div style={{ padding: "14px 20px", borderRadius: "12px", background: "rgba(7,9,15,0.86)", border: "1px solid var(--border)" }}>
            {errorMsg || "Iniciando stream..."}
          </div>
        </div>
      )}

      <div class="player-hud">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <button class="btn btn-glass btn-icon" onClick={closePlayer} aria-label="Volver">
              ←
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: "1.02rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {active.item.seriesName ? `${active.item.seriesName} — ${active.item.name}` : active.item.name}
              </div>
              <div style={{ fontSize: "0.78rem", color: "rgba(226,232,240,0.75)" }}>
                {active.isLive ? "● Emisión en directo" : active.item.overview?.slice(0, 72) || "Reproduciendo vía Jellyfin"}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {active.isLive && active.liveChannel?.alternatives && active.liveChannel.alternatives.length > 1 && (
              <div style={{ display: "flex", gap: "4px" }}>
                {active.liveChannel.alternatives.map((alt, idx) => (
                  <button
                    key={alt.id}
                    class={`btn btn-sm ${alt.id === active.item.id ? "btn-accent" : "btn-glass"}`}
                    onClick={() => {
                      switchLiveChannel(active.liveChannel!, alt.id);
                      pushToast(`Cambiado a Señal ${idx + 1}`);
                    }}
                  >
                    Señal {idx + 1}
                  </button>
                ))}
              </div>
            )}

            {active.isLive && (
              <button
                class="btn btn-glass btn-sm"
                onClick={() => setZapperOpen((v) => !v)}
              >
                ☰ Canales
              </button>
            )}

            {active.nextEpisode && (
              <button
                class="btn btn-glass btn-sm"
                onClick={() => {
                  const next = active.nextEpisode!;
                  setCurrentTime(0);
                  playerSessionSignal.value = { item: next, isLive: false, startPositionSec: 0 };
                  pushToast(`Siguiente: ${next.name}`);
                }}
              >
                Siguiente: E{active.nextEpisode.episodeNumber ?? ""} →
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gap: "10px" }}>
          {!active.isLive && (
            <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "0.8rem" }}>
              <span>{formatClock(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(duration))}
                value={Math.floor(currentTime)}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
                style={{ flex: 1, accentColor: "var(--accent)" }}
              />
              <span>{formatClock(duration)}</span>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                class="btn btn-glass btn-sm"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (v.paused) v.play().catch(() => {});
                  else v.pause();
                }}
              >
                {playing ? "⏸ Pausar" : "▶ Reproducir"}
              </button>
              {!active.isLive && (
                <>
                  <button
                    class="btn btn-glass btn-sm"
                    onClick={() => {
                      if (videoRef.current) videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                    }}
                  >
                    -10s
                  </button>
                  <button
                    class="btn btn-glass btn-sm"
                    onClick={() => {
                      if (videoRef.current) videoRef.current.currentTime += 10;
                    }}
                  >
                    +10s
                  </button>
                </>
              )}
              <button
                class="btn btn-glass btn-sm"
                onClick={() => {
                  if (!videoRef.current) return;
                  videoRef.current.muted = !videoRef.current.muted;
                  setMuted(videoRef.current.muted);
                }}
              >
                {muted ? "🔇" : "🔊"}
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", position: "relative" }}>
              <button
                class="btn btn-glass btn-sm"
                onClick={() => setPopover(popover === "tracks" ? null : "tracks")}
              >
                Audio / Subs
              </button>
              <button
                class="btn btn-glass btn-sm"
                onClick={() => setPopover(popover === "quality" ? null : "quality")}
              >
                Calidad
              </button>
              <button
                class="btn btn-glass btn-sm"
                onClick={() => {
                  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                  else overlayRef.current?.requestFullscreen?.().catch(() => {});
                }}
              >
                ⛶
              </button>

              {popover === "tracks" && (
                <div class="player-popover">
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
                    Audio
                  </div>
                  {audioStreams.length === 0 ? (
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Pista por defecto</div>
                  ) : (
                    audioStreams.map((a) => (
                      <button
                        key={a.index}
                        class={`popover-opt ${audioIndex === a.index ? "active" : ""}`}
                        onClick={() => {
                          setAudioIndex(a.index);
                          setPopover(null);
                          pushToast(`Audio: ${a.displayTitle}`);
                        }}
                      >
                        <span>{a.displayTitle}</span>
                        <span>{audioIndex === a.index ? "✓" : ""}</span>
                      </button>
                    ))
                  )}

                  <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)", marginTop: "6px" }}>
                    Subtítulos (VTT)
                  </div>
                  <button
                    class={`popover-opt ${subtitleIndex === null ? "active" : ""}`}
                    onClick={() => {
                      setSubtitleIndex(null);
                      setPopover(null);
                    }}
                  >
                    <span>Desactivados</span>
                    <span>{subtitleIndex === null ? "✓" : ""}</span>
                  </button>
                  {subtitleStreams.map((s) => (
                    <button
                      key={s.index}
                      class={`popover-opt ${subtitleIndex === s.index ? "active" : ""}`}
                      onClick={() => {
                        setSubtitleIndex(s.index);
                        setPopover(null);
                        pushToast(`Subtítulos: ${s.displayTitle}`);
                      }}
                    >
                      <span>{s.displayTitle}</span>
                      <span>{subtitleIndex === s.index ? "✓" : ""}</span>
                    </button>
                  ))}
                </div>
              )}

              {popover === "quality" && (
                <div class="player-popover">
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
                    Bitrate máximo
                  </div>
                  {BITRATE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      class={`popover-opt ${maxBitrate === opt.value ? "active" : ""}`}
                      onClick={() => {
                        setMaxBitrate(opt.value);
                        setPopover(null);
                        pushToast(`Calidad: ${opt.label}`);
                      }}
                    >
                      <span>{opt.label}</span>
                      <span>{maxBitrate === opt.value ? "✓" : ""}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {active.isLive && zapperOpen && (
        <aside class="zapper-drawer">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <strong>Canales Live TV</strong>
            <button class="btn btn-ghost btn-sm" onClick={() => setZapperOpen(false)}>
              ✕
            </button>
          </div>
          <input
            class="input-field"
            type="text"
            value={zapperQuery}
            onInput={(e) => setZapperQuery((e.target as HTMLInputElement).value)}
            placeholder="Filtrar canal..."
            style={{ marginBottom: "12px", padding: "9px 12px", fontSize: "0.86rem" }}
          />
          <div style={{ display: "grid", gap: "6px" }}>
            {zapperChannels.map((ch) => (
              <button
                key={ch.id}
                class="search-row"
                style={{
                  borderColor: ch.id === active.item.id ? "var(--accent)" : "transparent"
                }}
                onClick={() => {
                  switchLiveChannel(ch);
                  pushToast(`Cambiado a ${ch.name}`);
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.86rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {ch.isFavorite ? "★ " : ""}{ch.name}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {ch.currentProgram?.name || "En directo"}
                  </div>
                </div>
                <span class="badge badge-live">LIVE</span>
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}

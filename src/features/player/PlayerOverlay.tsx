import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type HlsType from "hls.js";
import { mediaApi } from "../../core/api";
import { groupDuplicateChannels } from "../../core/api/jellyfin";
import {
  castModalOpenSignal,
  castTargetSignal,
  homeDataSignal,
  liveChannelsSignal,
  playerSessionSignal,
  pushToast,
  sessionSignal
} from "../../core/state/store";
import type { LiveChannel, MediaSourceInfo } from "../../core/types";
import { BrandLoader } from "../../ui/components/BrandLoader";
import {
  IconAirplay,
  IconArrowBack,
  IconCast,
  IconCheck,
  IconClose,
  IconForward10,
  IconFullscreen,
  IconList,
  IconPause,
  IconPlay,
  IconReplay10,
  IconSkipNext,
  IconSubtitles,
  IconVolume
} from "../../ui/icons";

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
  { label: "Auto / Original", short: "Auto", value: 0 },
  { label: "1080p · 12 Mbps", short: "1080p", value: 12_000_000 },
  { label: "720p · 6 Mbps", short: "720p", value: 6_000_000 },
  { label: "Móvil · 3 Mbps", short: "480p", value: 3_000_000 }
];

type SidePanel = "tracks" | "quality" | "channels" | null;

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
  const [panel, setPanel] = useState<SidePanel>(null);
  const [zapperQuery, setZapperQuery] = useState("");
  const supportsAirplay =
    typeof window !== "undefined" && "WebKitPlaybackTargetAvailabilityEvent" in window;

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
    setPanel(null);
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
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT") return;

      if (e.key === "Escape") {
        if (panel) setPanel(null);
        else closePlayer();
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
  }, [active, mediaSource?.id, panel]);

  if (!active || !session) return null;

  const audioStreams = (mediaSource?.streams || []).filter((s) => s.type === "Audio");
  const subtitleStreams = (mediaSource?.streams || []).filter(
    (s) => s.type === "Subtitle" && s.isTextSubtitleStream !== false
  );

  const activeSubUrl =
    subtitleIndex !== null && !session.isDemo && mediaSource
      ? mediaApi.buildSubtitleUrl(session, active.item.id, mediaSource.id, subtitleIndex)
      : null;

  const activeQualityLabel =
    BITRATE_OPTIONS.find((b) => b.value === maxBitrate)?.short || active.item.qualityTag || "Auto";

  const titlePrimary = active.item.seriesName || active.item.name;
  const titleSecondary = active.isLive
    ? active.item.overview || "Emisión en directo"
    : active.item.seriesName
      ? `T${active.item.seasonNumber ?? 1} · E${active.item.episodeNumber ?? 1} · ${active.item.name}`
      : active.item.year
        ? String(active.item.year)
        : "";

  return (
    <div
      ref={overlayRef}
      class={`player-overlay ${hudHidden && !panel ? "hud-hidden" : ""}`}
      data-cooper-region="player"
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
        {activeSubUrl && <track key={activeSubUrl} kind="subtitles" src={activeSubUrl} default />}
      </video>

      {(loading || errorMsg) && (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", zIndex: 8 }}>
          {errorMsg ? (
            <div style={{ padding: "12px 20px", borderRadius: "var(--radius-full)", background: "rgba(16,20,29,0.88)", border: "1px solid var(--border)", fontSize: "0.875rem" }}>
              {errorMsg}
            </div>
          ) : (
            <BrandLoader compact />
          )}
        </div>
      )}

      <div class="player-hud">
        {/* Top Floating Bar */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--gutter-md)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--gutter-md)", minWidth: 0 }}>
            <button class="btn btn-glass btn-circle-sm" onClick={closePlayer} aria-label="Volver">
              <IconArrowBack size={20} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.1rem", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {titlePrimary}
              </h1>
              {titleSecondary && (
                <span style={{ fontSize: "0.78rem", color: "var(--cooper-text-muted)", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {titleSecondary}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--gutter-sm)", flexWrap: "wrap" }}>
            {active.isLive && active.liveChannel?.alternatives && active.liveChannel.alternatives.length > 1 && (
              <>
                {active.liveChannel.alternatives.map((alt, idx) => (
                  <button
                    key={alt.id}
                    class={`btn btn-sm ${alt.id === active.item.id ? "btn-primary" : "btn-glass"}`}
                    onClick={() => {
                      switchLiveChannel(active.liveChannel!, alt.id);
                      pushToast(`Señal ${idx + 1}`);
                    }}
                  >
                    Señal {idx + 1}
                  </button>
                ))}
              </>
            )}

            {active.isLive && (
              <button
                class="btn btn-glass btn-sm"
                onClick={() => setPanel(panel === "channels" ? null : "channels")}
              >
                <IconList size={17} />
                <span>Canales</span>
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
                <span>Siguiente episodio</span>
                <IconSkipNext size={17} />
              </button>
            )}
          </div>
        </header>

        {/* Discreet Floating Right Side Panel */}
        {panel && (
          <aside class="player-side-panel" aria-label="Opciones de reproducción">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(38,45,61,0.55)", paddingBottom: "10px" }}>
              <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>
                {panel === "tracks" ? "Audio y Subtítulos" : panel === "quality" ? "Calidad" : "Canales"}
              </strong>
              <button class="icon-btn" style={{ width: "30px", height: "30px" }} onClick={() => setPanel(null)} aria-label="Cerrar panel">
                <IconClose size={18} />
              </button>
            </div>

            {panel === "tracks" && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span class="panel-heading">Audio</span>
                  {audioStreams.length === 0 ? (
                    <span style={{ fontSize: "0.84rem", color: "var(--cooper-text-muted)", padding: "6px 0" }}>
                      Pista por defecto
                    </span>
                  ) : (
                    audioStreams.map((a) => (
                      <button
                        key={a.index}
                        class={`panel-option ${audioIndex === a.index ? "active" : ""}`}
                        onClick={() => {
                          setAudioIndex(a.index);
                          setPanel(null);
                          pushToast(`Audio: ${a.displayTitle}`);
                        }}
                      >
                        <span>{a.displayTitle}</span>
                        {audioIndex === a.index && (
                          <span style={{ color: "var(--cooper-accent)" }}>
                            <IconCheck size={17} />
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span class="panel-heading">Subtítulos</span>
                  <button
                    class={`panel-option ${subtitleIndex === null ? "active" : ""}`}
                    onClick={() => {
                      setSubtitleIndex(null);
                      setPanel(null);
                    }}
                  >
                    <span>Desactivados</span>
                    {subtitleIndex === null && (
                      <span style={{ color: "var(--cooper-accent)" }}>
                        <IconCheck size={17} />
                      </span>
                    )}
                  </button>
                  {subtitleStreams.map((s) => (
                    <button
                      key={s.index}
                      class={`panel-option ${subtitleIndex === s.index ? "active" : ""}`}
                      onClick={() => {
                        setSubtitleIndex(s.index);
                        setPanel(null);
                        pushToast(`Subtítulos: ${s.displayTitle}`);
                      }}
                    >
                      <span>{s.displayTitle}</span>
                      {subtitleIndex === s.index && (
                        <span style={{ color: "var(--cooper-accent)" }}>
                          <IconCheck size={17} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}

            {panel === "quality" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span class="panel-heading">Bitrate máximo</span>
                {BITRATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    class={`panel-option ${maxBitrate === opt.value ? "active" : ""}`}
                    onClick={() => {
                      setMaxBitrate(opt.value);
                      setPanel(null);
                      pushToast(`Calidad: ${opt.label}`);
                    }}
                  >
                    <span>{opt.label}</span>
                    {maxBitrate === opt.value && (
                      <span style={{ color: "var(--cooper-accent)" }}>
                        <IconCheck size={17} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {panel === "channels" && (
              <>
                <input
                  class="field-input"
                  type="search"
                  value={zapperQuery}
                  onInput={(e) => setZapperQuery((e.target as HTMLInputElement).value)}
                  placeholder="Filtrar canal..."
                />
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {zapperChannels.map((ch) => (
                    <button
                      key={ch.id}
                      class={`panel-option ${ch.id === active.item.id ? "active" : ""}`}
                      onClick={() => {
                        switchLiveChannel(ch);
                        pushToast(ch.name);
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {ch.name}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "var(--cooper-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {ch.currentProgram?.name || "En directo"}
                        </div>
                      </div>
                      {ch.id === active.item.id && <span class="live-dot" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}

        {/* Bottom Floating Playback Controls */}
        <footer style={{ display: "flex", flexDirection: "column", gap: "var(--gutter-md)" }}>
          {!active.isLive && (
            <div class="player-scrubber tabular-nums">
              <span style={{ color: "var(--cooper-text)" }}>{formatClock(currentTime)}</span>
              <input
                class="scrubber-input"
                type="range"
                min={0}
                max={Math.max(1, Math.floor(duration))}
                value={Math.floor(currentTime)}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
              />
              <span>{formatClock(duration)}</span>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--gutter-md)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--gutter-sm)" }}>
              <button
                class="btn btn-primary btn-circle"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (v.paused) v.play().catch(() => {});
                  else v.pause();
                }}
                aria-label={playing ? "Pausar" : "Reproducir"}
              >
                {playing ? <IconPause size={22} /> : <IconPlay size={22} />}
              </button>

              {!active.isLive && (
                <>
                  <button
                    class="icon-btn"
                    onClick={() => {
                      if (videoRef.current) videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                    }}
                    aria-label="Retroceder 10 segundos"
                  >
                    <IconReplay10 size={22} />
                  </button>
                  <button
                    class="icon-btn"
                    onClick={() => {
                      if (videoRef.current) videoRef.current.currentTime += 10;
                    }}
                    aria-label="Avanzar 10 segundos"
                  >
                    <IconForward10 size={22} />
                  </button>
                </>
              )}

              <button
                class="icon-btn"
                onClick={() => {
                  if (!videoRef.current) return;
                  videoRef.current.muted = !videoRef.current.muted;
                  setMuted(videoRef.current.muted);
                }}
                aria-label={muted ? "Activar sonido" : "Silenciar"}
              >
                <IconVolume size={22} muted={muted} />
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "var(--gutter-sm)" }}>
              <button
                class="btn btn-glass btn-sm"
                onClick={() => setPanel(panel === "tracks" ? null : "tracks")}
              >
                <IconSubtitles size={17} />
                <span class="hide-mobile">Audio / Subtítulos</span>
              </button>

              <button
                class="btn btn-glass btn-sm"
                onClick={() => setPanel(panel === "quality" ? null : "quality")}
              >
                <span>{activeQualityLabel}</span>
              </button>

              <button
                class="icon-btn"
                onClick={() => (castModalOpenSignal.value = true)}
                style={{ color: castTargetSignal.value ? "var(--cooper-accent)" : undefined }}
                aria-label="Enviar a dispositivo"
                title="Enviar a TV / dispositivo"
              >
                <IconCast size={20} active={Boolean(castTargetSignal.value)} />
              </button>

              {supportsAirplay && (
                <button
                  class="icon-btn"
                  onClick={() => {
                    const v = videoRef.current as (HTMLVideoElement & {
                      webkitShowPlaybackTargetPicker?: () => void;
                    }) | null;
                    v?.webkitShowPlaybackTargetPicker?.();
                  }}
                  aria-label="AirPlay"
                  title="AirPlay"
                >
                  <IconAirplay size={19} />
                </button>
              )}

              <button
                class="icon-btn"
                onClick={() => {
                  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                  else overlayRef.current?.requestFullscreen?.().catch(() => {});
                }}
                aria-label="Pantalla completa"
              >
                <IconFullscreen size={21} />
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

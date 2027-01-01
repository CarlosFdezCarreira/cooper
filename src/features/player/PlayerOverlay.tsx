import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type HlsType from "hls.js";
import { mediaApi } from "../../core/api";
import { groupDuplicateChannels, TICKS_PER_SECOND } from "../../core/api/jellyfin";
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
import { buildHlsConfig, formatHlsErrorMessage } from "./hlsConfig";
import {
  computeBufferedEnd,
  formatClock,
  formatSeekStatus,
  resolveDisplayTime,
  shouldIgnoreTimeUpdate
} from "./seekState";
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
  const seekGuardTimerRef = useRef<number | null>(null);
  const scrubTimeRef = useRef<number | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const playSessionIdRef = useRef<string>("");
  const activeStreamRef = useRef<{
    itemId: string;
    mediaSourceId?: string;
    playSessionId?: string;
    liveStreamId?: string;
    isLive: boolean;
  } | null>(null);

  const [hudHidden, setHudHidden] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedSec, setBufferedSec] = useState(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [pendingSeek, setPendingSeek] = useState<number | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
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

  const clearPendingSeek = () => {
    if (seekGuardTimerRef.current) {
      window.clearTimeout(seekGuardTimerRef.current);
      seekGuardTimerRef.current = null;
    }
    pendingSeekRef.current = null;
    setPendingSeek(null);
  };

  const commitSeek = (rawTargetSec: number) => {
    const video = videoRef.current;
    if (!video || active?.isLive) return;
    const knownDuration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : duration > 0
          ? duration
          : 0;
    const clamped =
      knownDuration > 0
        ? Math.max(0, Math.min(knownDuration, rawTargetSec))
        : Math.max(0, rawTargetSec);

    pendingSeekRef.current = clamped;
    setPendingSeek(clamped);
    setCurrentTime(clamped);
    setBuffering(true);
    resetHud();

    if (seekGuardTimerRef.current) window.clearTimeout(seekGuardTimerRef.current);
    seekGuardTimerRef.current = window.setTimeout(() => {
      pendingSeekRef.current = null;
      setPendingSeek(null);
    }, 10_000);

    video.currentTime = clamped;
  };

  const flushScrub = () => {
    if (scrubTimeRef.current === null) return;
    const target = scrubTimeRef.current;
    scrubTimeRef.current = null;
    setScrubTime(null);
    commitSeek(target);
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
    const initialDuration =
      active.item.runtimeTicks && active.item.runtimeTicks > 0
        ? active.item.runtimeTicks / TICKS_PER_SECOND
        : 0;
    setDuration(initialDuration);
    setCurrentTime(active.isLive ? 0 : active.startPositionSec || 0);
    setBufferedSec(0);
    setBuffering(false);
    scrubTimeRef.current = null;
    setScrubTime(null);
    clearPendingSeek();
    resetHud();

    return () => {
      document.body.style.overflow = "";
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      clearPendingSeek();
    };
  }, [active?.item.id]);

  const releaseActiveStream = (posSec = 0) => {
    const meta = activeStreamRef.current;
    if (!meta || !session) return;
    activeStreamRef.current = null;
    void mediaApi.reportPlayback(session, "stop", {
      itemId: meta.itemId,
      mediaSourceId: meta.mediaSourceId,
      playSessionId: meta.playSessionId,
      liveStreamId: meta.liveStreamId,
      positionSec: meta.isLive ? 0 : posSec
    });
    if (meta.isLive || meta.liveStreamId) {
      void mediaApi.closeLiveStream(session, {
        liveStreamId: meta.liveStreamId,
        playSessionId: meta.playSessionId
      });
    }
  };

  useEffect(() => {
    if (!active || !session) return;
    let cancelled = false;
    let retryTimer: number | null = null;
    setLoading(true);
    setErrorMsg(null);

    const startPlayback = async () => {
      try {
        const info = await mediaApi.getPlaybackInfo(session, active.item.id, {
          mediaSourceId: active.mediaSourceId,
          audioStreamIndex: audioIndex,
          maxBitrate: maxBitrate || undefined,
          isLive: active.isLive
        });
        if (cancelled) {
          if (active.isLive || info.liveStreamId) {
            void mediaApi.closeLiveStream(session, {
              liveStreamId: info.liveStreamId,
              playSessionId: info.playSessionId
            });
          }
          return;
        }

        playSessionIdRef.current = info.playSessionId;
        activeStreamRef.current = {
          itemId: active.item.id,
          mediaSourceId: info.mediaSource?.id || active.mediaSourceId,
          playSessionId: info.playSessionId,
          liveStreamId: info.liveStreamId,
          isLive: Boolean(active.isLive)
        };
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
            let networkRetries = 0;
            let mediaRetries = 0;
            const hls = new Hls(buildHlsConfig(Boolean(active.isLive), seekStart));
            hlsRef.current = hls;
            hls.loadSource(info.streamUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              if (!cancelled) {
                video.play().catch(() => {});
              }
            });
            hls.on(Hls.Events.FRAG_BUFFERED, () => {
              networkRetries = 0;
              mediaRetries = 0;
              if (!cancelled) {
                setLoading(false);
                setErrorMsg(null);
              }
            });
            hls.on(Hls.Events.ERROR, (_, data) => {
              if (!data.fatal || cancelled) return;

              if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 3) {
                networkRetries += 1;
                setLoading(true);
                if (retryTimer) window.clearTimeout(retryTimer);
                retryTimer = window.setTimeout(() => {
                  if (!cancelled && hlsRef.current === hls) {
                    hls.startLoad();
                  }
                }, 1200 * networkRetries);
                return;
              }

              if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
                mediaRetries += 1;
                if (mediaRetries === 2) {
                  hls.swapAudioCodec();
                }
                hls.recoverMediaError();
                return;
              }

              hls.destroy();
              if (hlsRef.current === hls) {
                hlsRef.current = null;
              }
              setLoading(false);
              setErrorMsg(formatHlsErrorMessage(data, active.isLive));
            });
          } else {
            setErrorMsg("Este navegador no soporta HLS.");
          }
        } else {
          video.src = info.streamUrl;
          if (seekStart > 0) video.currentTime = seekStart;
          await video.play().catch(() => {});
        }

        void mediaApi.reportPlayback(session, "start", {
          itemId: active.item.id,
          mediaSourceId: info.mediaSource?.id || active.mediaSourceId,
          playSessionId: info.playSessionId,
          liveStreamId: info.liveStreamId,
          positionSec: active.isLive ? 0 : seekStart
        });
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
      const meta = activeStreamRef.current;
      if (!video || !meta) return;
      void mediaApi.reportPlayback(session, "progress", {
        itemId: meta.itemId,
        mediaSourceId: meta.mediaSourceId,
        playSessionId: meta.playSessionId,
        liveStreamId: meta.liveStreamId,
        positionSec: meta.isLive ? 0 : video.currentTime,
        isPaused: video.paused
      });
    }, 15000);

    const onPageHide = () => {
      releaseActiveStream(videoRef.current?.currentTime || 0);
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", onPageHide);
      if (retryTimer) window.clearTimeout(retryTimer);
      window.clearInterval(progressTimer);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      releaseActiveStream(videoRef.current?.currentTime || 0);
    };
  }, [active?.item.id, active?.mediaSourceId, audioIndex, maxBitrate, retryNonce]);

  const closePlayer = () => {
    const video = videoRef.current;
    releaseActiveStream(video?.currentTime || 0);
    if (active && !active.isLive) {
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
        const base = resolveDisplayTime(video.currentTime, scrubTimeRef.current, pendingSeekRef.current);
        commitSeek(base - 10);
      } else if (e.key === "ArrowRight" && !active.isLive) {
        e.preventDefault();
        const base = resolveDisplayTime(video.currentTime, scrubTimeRef.current, pendingSeekRef.current);
        commitSeek(base + 10);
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

  const displayTime = resolveDisplayTime(currentTime, scrubTime, pendingSeek);
  const effectiveDuration = Math.max(duration, displayTime, 1);
  const progressPct = Math.max(0, Math.min(100, (displayTime / effectiveDuration) * 100));
  const bufferedPct = Math.max(
    progressPct,
    Math.max(0, Math.min(100, (bufferedSec / effectiveDuration) * 100))
  );
  const statusLabel = formatSeekStatus({
    pendingSeek,
    buffering,
    loading,
    isLive: active.isLive
  });
  const keepHudVisible = Boolean(
    panel || loading || buffering || scrubTime !== null || pendingSeek !== null || errorMsg
  );

  return (
    <div
      ref={overlayRef}
      class={`player-overlay ${hudHidden && !keepHudVisible ? "hud-hidden" : ""}`}
      data-cooper-region="player"
      onMouseMove={resetHud}
    >
      <video
        ref={videoRef}
        class="player-video"
        playsInline
        crossOrigin="anonymous"
        onLoadStart={() => setBuffering(true)}
        onWaiting={() => setBuffering(true)}
        onStalled={() => setBuffering(true)}
        onSeeking={() => setBuffering(true)}
        onSeeked={(e) => {
          const v = e.target as HTMLVideoElement;
          clearPendingSeek();
          setCurrentTime(v.currentTime);
          setBufferedSec(computeBufferedEnd(v));
          if (v.readyState >= 3) setBuffering(false);
        }}
        onCanPlay={() => {
          setLoading(false);
          setBuffering(false);
        }}
        onPlaying={() => {
          setPlaying(true);
          setLoading(false);
          setBuffering(false);
          clearPendingSeek();
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onProgress={(e) => setBufferedSec(computeBufferedEnd(e.target as HTMLVideoElement))}
        onTimeUpdate={(e) => {
          const v = e.target as HTMLVideoElement;
          setBufferedSec(computeBufferedEnd(v));
          if (!shouldIgnoreTimeUpdate(scrubTimeRef.current !== null, pendingSeekRef.current, v.currentTime)) {
            setCurrentTime(v.currentTime);
          }
        }}
        onLoadedMetadata={(e) => {
          const d = (e.target as HTMLVideoElement).duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onDurationChange={(e) => {
          const d = (e.target as HTMLVideoElement).duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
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

      {(loading || buffering || errorMsg) && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            pointerEvents: errorMsg ? "auto" : "none",
            zIndex: 8
          }}
        >
          {errorMsg ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                maxWidth: "min(440px, 90vw)",
                textAlign: "center",
                padding: "18px 22px",
                borderRadius: "var(--radius-lg)",
                background: "rgba(16,20,29,0.92)",
                border: "1px solid var(--border)",
                fontSize: "0.9rem"
              }}
            >
              <span>{errorMsg}</span>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                <button
                  class="btn btn-primary btn-sm"
                  onClick={() => {
                    setErrorMsg(null);
                    setRetryNonce((n) => n + 1);
                  }}
                >
                  Reintentar
                </button>
                {active.isLive &&
                  active.liveChannel?.alternatives &&
                  active.liveChannel.alternatives.length > 1 && (() => {
                    const alts = active.liveChannel!.alternatives!;
                    const curIdx = alts.findIndex((a) => a.id === active.item.id);
                    const nextAlt = alts[(curIdx + 1) % alts.length];
                    return (
                      <button
                        class="btn btn-glass btn-sm"
                        onClick={() => {
                          switchLiveChannel(active.liveChannel!, nextAlt.id);
                          pushToast(`Probando señal ${((curIdx + 1) % alts.length) + 1}`);
                        }}
                      >
                        Probar otra señal
                      </button>
                    );
                  })()}
              </div>
            </div>
          ) : (
            <div class="player-status-stack">
              <BrandLoader compact />
              {statusLabel && <span class="player-status-pill tabular-nums">{statusLabel}</span>}
            </div>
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
              <span style={{ color: "var(--cooper-text)" }}>{formatClock(displayTime)}</span>
              <input
                class={`scrubber-input ${pendingSeek !== null || buffering ? "is-seeking" : ""}`}
                type="range"
                min={0}
                max={Math.max(1, Math.floor(effectiveDuration))}
                value={Math.floor(displayTime)}
                style={
                  {
                    "--scrubber-progress": `${progressPct.toFixed(2)}%`,
                    "--scrubber-buffered": `${bufferedPct.toFixed(2)}%`
                  } as Record<string, string>
                }
                aria-label="Barra de progreso"
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  scrubTimeRef.current = val;
                  setScrubTime(val);
                  resetHud();
                }}
                onChange={(e) => {
                  if (scrubTimeRef.current !== null) {
                    flushScrub();
                  } else {
                    commitSeek(Number((e.target as HTMLInputElement).value));
                  }
                }}
                onPointerUp={flushScrub}
                onBlur={flushScrub}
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
                      const base = resolveDisplayTime(
                        videoRef.current?.currentTime || currentTime,
                        scrubTimeRef.current,
                        pendingSeekRef.current
                      );
                      commitSeek(base - 10);
                    }}
                    aria-label="Retroceder 10 segundos"
                  >
                    <IconReplay10 size={22} />
                  </button>
                  <button
                    class="icon-btn"
                    onClick={() => {
                      const base = resolveDisplayTime(
                        videoRef.current?.currentTime || currentTime,
                        scrubTimeRef.current,
                        pendingSeekRef.current
                      );
                      commitSeek(base + 10);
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

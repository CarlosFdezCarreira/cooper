export function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function resolveDisplayTime(
  currentTime: number,
  scrubTime: number | null,
  pendingSeek: number | null
): number {
  if (scrubTime !== null) return scrubTime;
  if (pendingSeek !== null) return pendingSeek;
  return currentTime;
}

export function shouldIgnoreTimeUpdate(
  isScrubbing: boolean,
  pendingSeek: number | null,
  videoTime: number
): boolean {
  if (isScrubbing) return true;
  if (pendingSeek !== null && Math.abs(videoTime - pendingSeek) > 1.5) {
    return true;
  }
  return false;
}

export function formatSeekStatus(opts: {
  pendingSeek: number | null;
  buffering: boolean;
  loading: boolean;
  isLive?: boolean;
}): string | null {
  if (opts.pendingSeek !== null && !opts.isLive) {
    return `Saltando a ${formatClock(opts.pendingSeek)}…`;
  }
  if (opts.loading) {
    return opts.isLive ? "Conectando directo…" : "Cargando vídeo…";
  }
  if (opts.buffering) {
    return "Cargando…";
  }
  return null;
}

export function computeBufferedEnd(video: Pick<HTMLVideoElement, "buffered" | "currentTime">): number {
  const ranges = video.buffered;
  if (!ranges || ranges.length === 0) return 0;
  const now = video.currentTime;
  for (let i = 0; i < ranges.length; i++) {
    const start = ranges.start(i);
    const end = ranges.end(i);
    if (now >= start - 0.5 && now <= end + 0.5) {
      return end;
    }
  }
  return ranges.end(ranges.length - 1);
}

import type { HlsConfig } from "hls.js";

export interface HlsErrorLike {
  type?: string;
  details?: string;
  fatal?: boolean;
  response?: {
    code?: number;
  };
}

export function buildHlsConfig(isLive: boolean, seekStart: number): Partial<HlsConfig> {
  if (isLive) {
    return {
      enableWorker: true,
      lowLatencyMode: false,
      startPosition: -1,
      liveSyncDurationCount: 3,
      liveMaxLatencyDurationCount: 10,
      maxBufferLength: 20,
      maxMaxBufferLength: 40,
      backBufferLength: 30,
      manifestLoadingTimeOut: 25_000,
      manifestLoadingMaxRetry: 4,
      manifestLoadingRetryDelay: 1_500,
      levelLoadingTimeOut: 25_000,
      levelLoadingMaxRetry: 4,
      levelLoadingRetryDelay: 1_500,
      fragLoadingTimeOut: 25_000,
      fragLoadingMaxRetry: 6,
      fragLoadingRetryDelay: 1_000
    };
  }

  return {
    enableWorker: true,
    startPosition: seekStart > 0 ? seekStart : -1,
    manifestLoadingTimeOut: 15_000,
    manifestLoadingMaxRetry: 3,
    fragLoadingTimeOut: 20_000,
    fragLoadingMaxRetry: 4
  };
}

export function formatHlsErrorMessage(data: HlsErrorLike, isLive = false): string {
  const code = data.response?.code;
  const details = data.details || "";
  const type = data.type || "";

  if (code === 404) {
    return isLive
      ? "El canal no devolvió señal (HTTP 404)."
      : "Stream no encontrado en el servidor (HTTP 404).";
  }

  if (typeof code === "number" && code >= 500) {
    return isLive
      ? `El servidor no pudo abrir el canal (HTTP ${code}).`
      : `Error del servidor al servir el stream (HTTP ${code}).`;
  }

  if (details.toLowerCase().includes("timeout")) {
    return isLive
      ? "El canal tardó demasiado en responder (timeout)."
      : "Tiempo de espera agotado al cargar el stream.";
  }

  if (type === "networkError") {
    return isLive
      ? "Corte de red o señal interrumpida en el directo."
      : "Error de red al cargar el stream HLS.";
  }

  if (type === "mediaError") {
    return "Error de decodificación en el flujo de vídeo.";
  }

  return details
    ? `Error de reproducción HLS (${details}).`
    : "Error de reproducción HLS en el stream.";
}

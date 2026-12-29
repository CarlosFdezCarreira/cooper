import { appConfig } from "../config";

const DEVICE_ID_KEY = "cooper.deviceId.v1";
const CLIENT_NAME = "Cooper";
const CLIENT_VERSION = "0.2.0";

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `cooper-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return "cooper-ephemeral";
  }
}

export function buildMediaBrowserHeader(token?: string): string {
  const parts = [
    `Client="${CLIENT_NAME}"`,
    `Device="Web"`,
    `DeviceId="${getDeviceId()}"`,
    `Version="${CLIENT_VERSION}"`
  ];
  if (token) {
    parts.push(`Token="${token}"`);
  }
  return `MediaBrowser ${parts.join(", ")}`;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function jfFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "DELETE";
    token?: string;
    body?: unknown;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const { method = "GET", token, body, signal, timeoutMs = 15000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort);

  const headers: Record<string, string> = {
    Authorization: buildMediaBrowserHeader(token),
    Accept: "application/json"
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const res = await fetch(`${appConfig.apiBase}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });

    if (!res.ok) {
      let detail = `${res.status} ${res.statusText}`;
      try {
        const text = await res.text();
        if (text) detail = text.slice(0, 180);
      } catch {
        // ignore body read error
      }
      throw new ApiError(detail, res.status);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return undefined as T;
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

export function buildImageUrl(
  itemId: string,
  type: "Primary" | "Backdrop" | "Logo" = "Primary",
  opts: { width?: number; tag?: string; quality?: number } = {}
): string {
  const params = new URLSearchParams();
  params.set("fillWidth", String(opts.width || (type === "Backdrop" ? 1280 : 360)));
  params.set("quality", String(opts.quality || 82));
  params.set("format", "webp");
  if (opts.tag) params.set("tag", opts.tag);
  const path = type === "Backdrop" ? `/Items/${itemId}/Images/Backdrop/0` : `/Items/${itemId}/Images/${type}`;
  return `${appConfig.apiBase}${path}?${params.toString()}`;
}

export function buildUserAvatarUrl(userId: string, tag?: string): string | undefined {
  if (!tag) return undefined;
  return `${appConfig.apiBase}/Users/${userId}/Images/Primary?width=128&quality=82&format=webp&tag=${encodeURIComponent(tag)}`;
}

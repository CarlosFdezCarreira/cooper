import type { CooperConfig } from "./types";

declare global {
  interface Window {
    __COOPER_CONFIG__?: Partial<CooperConfig>;
  }
}

const DEFAULT_CONFIG: CooperConfig = {
  brandName: "cooper",
  brandTagline: "Lightweight cinema, series & Live TV",
  accentColor: "#38BDF8",
  logoUrl: "",
  loaderUrl: "",
  faviconUrl: "",
  enableLiveTv: true,
  enableDemo: false,
  defaultLang: "es",
  apiBase: "/jf"
};

function sanitizeHexColor(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function loadConfig(): CooperConfig {
  const injected = typeof window !== "undefined" ? window.__COOPER_CONFIG__ || {} : {};
  return {
    brandName: (injected.brandName || DEFAULT_CONFIG.brandName).trim() || DEFAULT_CONFIG.brandName,
    brandTagline: (injected.brandTagline || DEFAULT_CONFIG.brandTagline).trim(),
    accentColor: sanitizeHexColor(injected.accentColor, DEFAULT_CONFIG.accentColor),
    logoUrl: (injected.logoUrl || "").trim(),
    loaderUrl: (injected.loaderUrl || "").trim(),
    faviconUrl: (injected.faviconUrl || "").trim(),
    enableLiveTv: injected.enableLiveTv !== undefined ? Boolean(injected.enableLiveTv) : DEFAULT_CONFIG.enableLiveTv,
    enableDemo: injected.enableDemo !== undefined ? Boolean(injected.enableDemo) : DEFAULT_CONFIG.enableDemo,
    defaultLang: injected.defaultLang === "en" ? "en" : "es",
    apiBase: (injected.apiBase || DEFAULT_CONFIG.apiBase).replace(/\/$/, "")
  };
}

export const appConfig: CooperConfig = loadConfig();

export function applyRuntimeBranding(cfg: CooperConfig): void {
  if (typeof document === "undefined") return;
  document.title = cfg.brandName;
  document.documentElement.lang = cfg.defaultLang;
  document.documentElement.style.setProperty("--cooper-accent", cfg.accentColor);
  document.documentElement.style.setProperty("--accent", cfg.accentColor);

  if (cfg.faviconUrl) {
    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = cfg.faviconUrl;
    if (/\.svg(\?|$)/i.test(cfg.faviconUrl)) {
      icon.type = "image/svg+xml";
    } else {
      icon.removeAttribute("type");
    }

    let appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (!appleIcon) {
      appleIcon = document.createElement("link");
      appleIcon.rel = "apple-touch-icon";
      document.head.appendChild(appleIcon);
    }
    appleIcon.href = cfg.faviconUrl;
  }
}

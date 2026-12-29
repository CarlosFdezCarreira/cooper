import type { MediaSourceInfo } from "./types";

export interface ParsedMediaSource {
  source: MediaSourceInfo;
  origin: "local" | "remote";
  cached: boolean;
  provider: string;
  resolution: string;
  format?: string;
  codec?: string;
  hdr: string[];
  audio: string[];
  languages: string[];
  sizeLabel?: string;
  bitrateLabel?: string;
  compactSummary: string;
  searchBlob: string;
}

const REMOTE_PREFIX_RE = /^\s*\[[A-Z]{2,4}\s*[⚡+⏳☁️]?[^\]]*\]/;
const EMOJI_STREAM_RE = /[🎥🎞️🏷️📺🎧🔊📦⏱️🌐🔍📁]/u;

const LANGUAGE_PATTERNS: [RegExp, string][] = [
  [/\b(spanish|castellano|español|esp|spa)\b/i, "Español"],
  [/\b(latino|latin\s*american|es-la)\b/i, "Latino"],
  [/\b(english|eng)\b/i, "English"],
  [/\b(multi)\b/i, "Multi"],
  [/\b(dual\s*audio|dual)\b/i, "Dual"],
  [/\b(french|français|vf2|vff)\b/i, "Français"],
  [/\b(japanese|jpn)\b/i, "日本語"],
  [/\b(italian|ita)\b/i, "Italiano"],
  [/\b(german|ger|deu)\b/i, "Deutsch"],
  [/\b(portuguese|por)\b/i, "Português"],
  [/\b(russian|rus)\b/i, "Русский"],
  [/\b(hungarian|hun)\b/i, "Magyar"],
  [/\b(chinese|chi|zho)\b/i, "中文"]
];

const PROVIDER_PATTERNS: [RegExp, string][] = [
  [/\btorrentio\b/i, "Torrentio"],
  [/\bcomet\b/i, "Comet"],
  [/\bmediafusion\b/i, "MediaFusion"],
  [/\bpeerflix\b/i, "Peerflix"],
  [/\bjackettio\b/i, "Jackettio"],
  [/\bknightcrawler\b/i, "KnightCrawler"],
  [/\bannatar\b/i, "Annatar"],
  [/\bformulio\b/i, "Formulio"],
  [/\bstremthru\b/i, "StremThru"],
  [/\bdebridio\b/i, "Debridio"]
];

function detectOrigin(src: MediaSourceInfo): "local" | "remote" {
  if (src.isRemote) return "remote";
  if (src.protocol && src.protocol.toLowerCase() === "http") return "remote";
  if (src.path && (/^https?:\/\//i.test(src.path) || /\.strm$/i.test(src.path))) return "remote";
  if (REMOTE_PREFIX_RE.test(src.name) || EMOJI_STREAM_RE.test(src.name)) return "remote";
  return "local";
}

function formatBytes(bytes?: number): string | undefined {
  if (!bytes || bytes <= 0) return undefined;
  const gb = bytes / 1_073_741_824;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  const mb = bytes / 1_048_576;
  return `${Math.round(mb)} MB`;
}

function extractResolution(src: MediaSourceInfo): string {
  const name = src.name;
  if (/\b(2160p|4k|uhd)\b/i.test(name)) return "4K";
  if (/\b1080p\b/i.test(name)) return "1080p";
  if (/\b720p\b/i.test(name)) return "720p";
  if (/\b(480p|576p)\b/i.test(name)) return "SD";

  const video = src.streams.find((s) => s.type === "Video");
  if (video?.displayTitle) {
    if (/4k|2160/i.test(video.displayTitle)) return "4K";
    if (/1080/i.test(video.displayTitle)) return "1080p";
    if (/720/i.test(video.displayTitle)) return "720p";
  }
  return "HD";
}

function extractFormat(name: string): string | undefined {
  if (/\bremux\b/i.test(name)) return "Remux";
  if (/\bblu-?ray|bdrip\b/i.test(name)) return "BluRay";
  if (/\bweb-?dl\b/i.test(name)) return "WEB-DL";
  if (/\bwebrip\b/i.test(name)) return "WEBRip";
  if (/\bhdtv\b/i.test(name)) return "HDTV";
  return undefined;
}

function extractCodec(src: MediaSourceInfo): string | undefined {
  const text = `${src.name} ${src.streams.find((s) => s.type === "Video")?.codec || ""}`;
  if (/\b(hevc|h\.?265|x265)\b/i.test(text)) return "HEVC";
  if (/\b(av1)\b/i.test(text)) return "AV1";
  if (/\b(h\.?264|x264|avc)\b/i.test(text)) return "H.264";
  return undefined;
}

function extractHdr(text: string): string[] {
  const out: string[] = [];
  if (/\b(dv|dolby\s*vision|dovi)\b/i.test(text)) out.push("DV");
  if (/\bhdr10\+/i.test(text)) out.push("HDR10+");
  else if (/\bhdr10\b/i.test(text)) out.push("HDR10");
  else if (/\bhdr\b/i.test(text)) out.push("HDR");
  return out;
}

function extractAudio(text: string): string[] {
  const out: string[] = [];
  if (/\batmos\b/i.test(text)) out.push("Atmos");
  if (/\btruehd\b/i.test(text)) out.push("TrueHD");
  if (/\bdts-?hd\b/i.test(text)) out.push("DTS-HD");
  else if (/\bdts\b/i.test(text)) out.push("DTS");
  if (/\b(dd\+|ddp|eac3)\b/i.test(text)) out.push("DD+");
  else if (/\b(ac3|dd)\b/i.test(text)) out.push("DD");
  else if (/\baac\b/i.test(text)) out.push("AAC");
  if (/\b7\.1\b/.test(text)) out.push("7.1");
  else if (/\b5\.1\b/.test(text)) out.push("5.1");
  return out.slice(0, 3);
}

function extractLanguages(src: MediaSourceInfo): string[] {
  const found: string[] = [];
  const streamLangs = src.streams
    .filter((s) => s.type === "Audio")
    .map((s) => `${s.language || ""} ${s.displayTitle || ""}`)
    .join(" ");
  const text = `${src.name} ${streamLangs}`;

  for (const [re, label] of LANGUAGE_PATTERNS) {
    if (re.test(text) && !found.includes(label)) {
      found.push(label);
    }
  }
  return found.slice(0, 4);
}

function extractProvider(name: string, origin: "local" | "remote"): string {
  if (origin === "local") return "En tu biblioteca";
  for (const [re, label] of PROVIDER_PATTERNS) {
    if (re.test(name)) return label;
  }
  return "Enlace externo";
}

export function parseMediaSource(src: MediaSourceInfo): ParsedMediaSource {
  const origin = detectOrigin(src);
  const cached = origin === "remote" && /[⚡+]/.test(src.name.slice(0, 24));
  const resolution = extractResolution(src);
  const format = extractFormat(src.name);
  const codec = extractCodec(src);
  const hdr = extractHdr(src.name);
  const audio = extractAudio(src.name);
  const languages = extractLanguages(src);
  const provider = extractProvider(src.name, origin);

  const sizeMatch = src.name.match(/(\d+(?:\.\d+)?)\s*(GB|MB)\b/i);
  const sizeLabel = sizeMatch
    ? `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}`
    : formatBytes(src.size);

  const bitrateMatch = src.name.match(/(\d+(?:\.\d+)?)\s*Mbps\b/i);
  const bitrateLabel = bitrateMatch
    ? `${bitrateMatch[1]} Mbps`
    : src.bitrate && src.bitrate > 0
      ? `${Math.round(src.bitrate / 1_000_000)} Mbps`
      : undefined;

  const summaryParts = [
    origin === "local" ? "Biblioteca" : provider,
    [resolution, hdr[0]].filter(Boolean).join(" "),
    format || audio[0],
    sizeLabel || bitrateLabel
  ].filter(Boolean);

  const compactSummary = summaryParts.join(" · ");
  const searchBlob = [
    src.name,
    provider,
    resolution,
    format,
    codec,
    ...hdr,
    ...audio,
    ...languages,
    sizeLabel,
    bitrateLabel
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return {
    source: src,
    origin,
    cached,
    provider,
    resolution,
    format,
    codec,
    hdr,
    audio,
    languages,
    sizeLabel,
    bitrateLabel,
    compactSummary,
    searchBlob
  };
}

export function sortMediaSources(sources: MediaSourceInfo[]): ParsedMediaSource[] {
  return sources.map(parseMediaSource).sort((a, b) => {
    if (a.origin !== b.origin) return a.origin === "local" ? -1 : 1;
    if (a.cached !== b.cached) return a.cached ? -1 : 1;
    return 0;
  });
}

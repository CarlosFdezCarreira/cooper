#!/usr/bin/env node
/**
 * Bundle budget & lazy-loading gate for Cooper.
 * Ensures the initial JS entry stays under 50 KB gzip and hls.js remains lazy-loaded.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const MAX_INITIAL_JS_GZIP_BYTES = 50 * 1024; // 50 KB gzip
const distDir = path.resolve("dist");
const indexPath = path.join(distDir, "index.html");

if (!fs.existsSync(indexPath)) {
  console.error("ERROR: dist/index.html not found. Run `npm run build` first.");
  process.exit(1);
}

const html = fs.readFileSync(indexPath, "utf8");
const scriptMatches = [...html.matchAll(/<script[^>]+src="([^"]+)"[^>]*>/g)].map((m) => m[1]);
const cssMatches = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g)]
  .map((m) => m[1])
  .filter((href) => href.startsWith("/assets/"));

if (scriptMatches.length === 0) {
  console.error("ERROR: No entry <script> tags found in dist/index.html.");
  process.exit(1);
}

let totalEntryJsGzip = 0;
let failed = false;

console.log("=== Cooper Bundle Budget Check ===");

for (const src of scriptMatches) {
  const rel = src.replace(/^\//, "");
  const fullPath = path.join(distDir, rel);
  if (!fs.existsSync(fullPath)) {
    console.error(`ERROR: Referenced entry script missing: ${rel}`);
    failed = true;
    continue;
  }
  const buf = fs.readFileSync(fullPath);
  const gz = zlib.gzipSync(buf, { level: 9 }).length;
  totalEntryJsGzip += gz;
  console.log(`Entry JS: ${rel} — ${(buf.length / 1024).toFixed(1)} KB raw / ${(gz / 1024).toFixed(2)} KB gzip`);

  const text = buf.toString("utf8");
  if (text.includes("hls.js") || text.includes("manifestParsed")) {
    console.error(`ERROR: hls.js appears to be bundled into initial entry ${rel}. Keep it dynamically imported.`);
    failed = true;
  }
}

for (const href of cssMatches) {
  const rel = href.replace(/^\//, "");
  const fullPath = path.join(distDir, rel);
  if (fs.existsSync(fullPath)) {
    const buf = fs.readFileSync(fullPath);
    const gz = zlib.gzipSync(buf, { level: 9 }).length;
    console.log(`Entry CSS: ${rel} — ${(buf.length / 1024).toFixed(1)} KB raw / ${(gz / 1024).toFixed(2)} KB gzip`);
  }
}

console.log(
  `Total initial JS gzip: ${(totalEntryJsGzip / 1024).toFixed(2)} KB / ${(MAX_INITIAL_JS_GZIP_BYTES / 1024).toFixed(0)} KB budget`
);

if (totalEntryJsGzip > MAX_INITIAL_JS_GZIP_BYTES) {
  console.error(
    `ERROR: Initial JS bundle (${(totalEntryJsGzip / 1024).toFixed(2)} KB gzip) exceeds budget of ${(MAX_INITIAL_JS_GZIP_BYTES / 1024).toFixed(0)} KB gzip.`
  );
  failed = true;
}

if (failed) {
  process.exit(1);
}

console.log("OK: Bundle budget and lazy-loading invariants passed.");

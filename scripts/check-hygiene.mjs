#!/usr/bin/env node
/**
 * Public repository hygiene gate for Cooper.
 * Fails if private LAN/Tailscale IPs, secrets, or keys are accidentally committed.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const IGNORED_DIRS = new Set(["node_modules", "dist", ".git"]);
const TEXT_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".css", ".html",
  ".md", ".yml", ".yaml", ".sh", ".svg", ".env", ".example", ""
]);

const RULES = [
  {
    name: "Private IPv4 address (RFC1918 / Tailscale CGNAT)",
    regex: /\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b/g
  },
  {
    name: "Private key header",
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g
  },
  {
    name: "GitHub personal access token",
    regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g
  }
];

function collectFiles() {
  try {
    const out = execSync("git ls-files", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\n").map((s) => s.trim()).filter(Boolean);
  } catch {
    const files = [];
    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else files.push(full);
      }
    }
    walk(".");
    return files;
  }
}

const files = collectFiles();
let violations = 0;

for (const file of files) {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) continue;
  const ext = path.extname(file);
  if (!TEXT_EXTENSIONS.has(ext) && !file.endsWith("Dockerfile")) continue;

  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of RULES) {
      rule.regex.lastIndex = 0;
      const match = rule.regex.exec(line);
      if (match) {
        console.error(`HYGIENE VIOLATION [${rule.name}] ${file}:${i + 1} -> ${match[0]}`);
        violations++;
      }
    }
  }
}

if (violations > 0) {
  console.error(`\nFAILED: ${violations} hygiene violation(s) found.`);
  process.exit(1);
}

console.log(`OK: Hygiene check passed (${files.length} files scanned).`);

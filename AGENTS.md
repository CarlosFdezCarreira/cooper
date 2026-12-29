# Cooper — Agent & Contributor Guide

Cooper is an ultra-lightweight, white-label open-source web & PWA frontend for **Jellyfin** (GPL-3.0).
This file is the single source of truth for AI coding agents and human contributors. `CLAUDE.md` imports it via `@AGENTS.md`.

## 1. Non-Negotiable Invariants
1. **100 % generic & white-label:** Never hardcode personal brand names, logos, private domains, LAN/Tailscale IPs, or instance-specific behavior into the repository. Branding lives exclusively in runtime env vars (`APP_*`) and mounted assets (`/custom.css`, `APP_LOGO_URL`, `APP_LOADER_URL`).
2. **Strict performance budget:** Keep the initial JS bundle under **50 KB gzip** (`npm run check:bundle`). Heavy libraries such as `hls.js` MUST stay dynamically imported inside the player feature (`import("hls.js")`), never in the main entry chunk.
3. **Minimal dependency surface:** Preact 10 + `@preact/signals` + TypeScript 5 + native CSS custom properties. Do not introduce React, heavy UI kits, CSS-in-JS, or runtime state frameworks without an ADR.
4. **Clean cinema UI:** Posters (`2:3`) stay free of cluttered overlay badges. Use `--cooper-*` tokens from `src/ui/tokens.css` and `data-cooper-region` attributes so `/custom.css` overrides never break.
5. **Multi-device ergonomics:** Every interactive view must work on desktop, mobile PWA (floating bottom nav), and TV/keyboard (`:focus-visible` states + `src/core/navigation/spatialNav.ts`).
6. **Public hygiene:** Zero secrets, private IPs (`192.168.*`, `100.*`, `10.*`), or private domains anywhere in code, tests, fixtures, or docs. Enforced automatically by `npm run check:hygiene`.

## 2. Repository Map
- `src/app.tsx` & `src/main.tsx` — App shell, top-level routing, and mount point.
- `src/core/api/` — Jellyfin REST client (`client.ts`), typed endpoints & mappers (`jellyfin.ts`), demo fallback (`mock.ts`), and barrel (`index.ts`).
- `src/core/state/` — `@preact/signals` stores (`store.ts`, `playback.ts`).
- `src/core/config.ts` & `src/core/types.ts` — Runtime config loader (`window.__COOPER_CONFIG__`) and domain types.
- `src/core/mediaSources.ts` — Media source classification (local library vs. external streams), parsing, and sorting.
- `src/core/navigation/spatialNav.ts` — Keyboard / D-Pad focus navigation helpers.
- `src/features/` — Vertical slices: `auth/`, `home/`, `catalog/`, `detail/`, `live/`, `player/`, `search/`, `cast/`.
- `src/ui/` — Design tokens (`tokens.css`), base stylesheet (`base.css`), inline SVG icons (`icons.tsx`), and shared components (`components/`).
- `docker/` & `Dockerfile` — Unprivileged Nginx container (`:8080`), `/jf/` reverse proxy, and inline `__COOPER_CONFIG__` injection (`docker/entrypoint.sh`).
- `tests/` — Vitest unit tests and anonymized Jellyfin JSON fixtures (`tests/fixtures/`).
- `scripts/` — Automated harness gates (`check-bundle.mjs`, `check-hygiene.mjs`).

## 3. Verification Harness
Run the full verification pipeline before opening or updating any PR:

```bash
npm run check
```

This runs, in order:
1. `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`).
2. `npm test` — Vitest unit suite (runs offline against pure logic and `tests/fixtures/`).
3. `npm run build` — Production Vite bundle.
4. `npm run check:bundle` — Fails if the initial JS entry exceeds 50 KB gzip or if `hls.js` leaks into the main chunk.
5. `npm run check:hygiene` — Scans tracked files for private IPs, secrets, or personal deployment leaks.

For visual verification without a live Jellyfin server, run `npm run dev` with `APP_ENABLE_DEMO=true` (or use the Demo mode button on the login screen).

## 4. Progressive Documentation (Read Only What You Need)
- Architecture & data flow → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Visual tokens & UI rules → [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- White-label theming & custom assets → [docs/THEMING.md](docs/THEMING.md)
- Testing & anonymized fixtures → [docs/TESTING.md](docs/TESTING.md)
- Key architectural decisions → `docs/adr/`
- Step-by-step repo recipes (skills) → `.agents/skills/` (`add-runtime-config`, `add-feature`)

## 5. Git & PR Discipline
- Work on focused feature/fix branches (`feat/...`, `fix/...`, `chore/...`). Never force-push or rewrite shared history.
- Keep docs and `AGENTS.md` in sync whenever you add a runtime variable, feature slice, or architectural rule.

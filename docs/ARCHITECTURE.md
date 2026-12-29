# Cooper Architecture

## High-Level Data Flow

```text
Browser / PWA / TV
   │
   ├── Static assets + inline window.__COOPER_CONFIG__  (Nginx :8080)
   ├── /custom.css & /branding/* (optional mounted volumes)
   └── /jf/*  ──► Nginx reverse proxy (with WebP image cache) ──► Jellyfin Server
```

1. **Zero-request runtime configuration:** `docker/entrypoint.sh` renders `window.__COOPER_CONFIG__` inline into `index.html` at container startup (replacing `<!--COOPER_CONFIG-->`) and writes `/etc/nginx/conf.d/default.conf` from `/etc/nginx/cooper.conf.template` using `JELLYFIN_UPSTREAM`.
2. **Same-origin API proxy (`/jf/`):** All Jellyfin REST calls go through `/jf/` so Cooper avoids CORS configuration issues, keeps Jellyfin's internal address hidden from browsers, and caches `/jf/Items/*/Images/*` thumbnails locally in Nginx.
3. **Client state (`@preact/signals`):**
   - `src/core/state/store.ts` holds session, route, home data, catalog, live channels, search overlay, and selected item state.
   - `src/core/state/playback.ts` holds active player session, remote Jellyfin cast sessions (`/Sessions`), and AirPlay availability.
4. **API layer (`src/core/api/`):**
   - `client.ts` builds the `MediaBrowser` authorization header and wraps `fetch`.
   - `jellyfin.ts` contains typed REST calls and pure mappers (`mapJellyfinItem`, `mapLiveChannel`, `groupDuplicateChannels`, `mapCastSession`, `computeEpgProgress`). Keep mappers pure so they are trivially unit-tested.
   - `mock.ts` provides offline demo data when `session.isDemo` is true.
   - `index.ts` dispatches between real Jellyfin and demo mode.
5. **Feature slices (`src/features/`):** Each domain (`auth`, `home`, `catalog`, `detail`, `live`, `player`, `search`, `cast`) owns its components and feature-specific helpers, importing shared primitives from `src/core/` and `src/ui/`.

## Playback & Lazy Loading
- `src/features/player/PlayerView.tsx` dynamically imports `hls.js` only when HLS playback is needed and native HLS is unavailable.
- Never import `hls.js` at top level in `src/app.tsx`, `src/core/`, or any non-player module.

## Build & Container Lifecycle
- Multi-stage `Dockerfile`:
  1. `node:22-alpine` runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`.
  2. `nginxinc/nginx-unprivileged:1.27-alpine` serves `/usr/share/nginx/html` on port `8080`.
- Notice: `/etc/nginx/cooper.conf.template` is intentionally placed outside `/etc/nginx/templates/` so Nginx's built-in `envsubst` entrypoint does not clobber Nginx `$uri`/`$host` variables.

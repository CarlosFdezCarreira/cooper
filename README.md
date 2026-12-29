# Cooper

**Cooper** is an ultra-lightweight, customizable, white-label web & PWA frontend for **[Jellyfin](https://jellyfin.org/)**, focused 100% on the viewer experience.

> Built with **Preact + `@preact/signals` + Vite + TypeScript + native CSS**, served from an unprivileged **`nginx:1.27-alpine`** container (~15 MB RAM, zero Node runtime in production).

## Highlights

- **Decoupled from Jellyfin Admin:** Keep your existing Jellyfin server as the core engine (users, permissions, hardware transcoding, progress sync, Live TV, plugins) while giving viewers a clean cinema/TV UI.
- **Zero-Overhead White-Label Branding:** Customize brand name, tagline, accent color, logo, and modules via environment variables injected inline into `index.html` at container startup (zero extra HTTP requests).
- **Built-in `/jf/` Reverse Proxy & WebP Image Cache:** Eliminates CORS, hides internal server addresses, and caches resized WebP posters directly in Nginx.
- **Lazy HLS Player:** `hls.js` is code-split and loaded only when playback starts (and skipped completely on Safari/iOS where HLS is native).
- **Live TV & EPG Ready:** Displays channels and current broadcast progress configured in Jellyfin Live TV.
- **Multi-Device & Keyboard/D-Pad Friendly:** Responsive mobile/tablet/desktop PWA with keyboard shortcuts (`/` search, `Space`, `←/→`, `F`, `M`, `Esc`) and large-screen (`≥1600px`) scaling.

## Quick Start (Docker Compose)

```yaml
services:
  cooper:
    image: ghcr.io/carlosfdezcarreira/cooper:latest
    restart: unless-stopped
    ports:
      - "8080:8080"
    environment:
      JELLYFIN_UPSTREAM: "http://jellyfin:8096"
      APP_BRAND_NAME: "Cooper"
      APP_ACCENT_COLOR: "#38bdf8"
      APP_ENABLE_LIVE_TV: "true"
      APP_ENABLE_DEMO: "false"
```

## Runtime Configuration (Environment Variables)

| Variable | Default | Description |
| --- | --- | --- |
| `JELLYFIN_UPSTREAM` | `http://jellyfin:8096` | Internal Jellyfin server URL proxied via `/jf/` |
| `APP_BRAND_NAME` | `Cooper` | Display brand name (trailing `+` is highlighted in accent color) |
| `APP_BRAND_TAGLINE` | `Lightweight cinema, series & Live TV` | Subtitle shown on login screen |
| `APP_ACCENT_COLOR` | `#38bdf8` | Primary hex accent color (`#RRGGBB`) |
| `APP_LOGO_URL` | *(empty)* | Optional custom logo URL |
| `APP_ENABLE_LIVE_TV` | `true` | Show/hide Live TV tab and Home rail |
| `APP_ENABLE_DEMO` | `false` | Show optional demo login without a Jellyfin server |
| `APP_DEFAULT_LANG` | `es` | Document language (`es` or `en`) |

For advanced styling without forking, mount a CSS file over `/usr/share/nginx/html/custom.css`.

## Local Development

```bash
npm install
JELLYFIN_UPSTREAM=http://localhost:8096 npm run dev
```

## License

Licensed under **GNU General Public License v3.0** — see [LICENSE](LICENSE).

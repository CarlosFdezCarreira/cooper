# White-Label Theming & Runtime Customization

Cooper is built to be customized **without forking or rebuilding the Docker image**. Every instance injects its own branding at container startup.

## 1. Runtime Environment Variables
| Variable | Default | Purpose |
| --- | --- | --- |
| `JELLYFIN_UPSTREAM` | `http://jellyfin:8096` | Internal URL of your Jellyfin server (proxied via `/jf/`). |
| `APP_BRAND_NAME` | `Cooper` | Brand name in document title, login, and fallback header wordmark. |
| `APP_BRAND_TAGLINE` | `Lightweight cinema, series & Live TV` | Short subtitle on the login screen. |
| `APP_ACCENT_COLOR` | `#38bdf8` | Hex accent color (`#RRGGBB`) mapped to `--cooper-accent`. |
| `APP_LOGO_URL` | *(empty)* | URL or mounted path (e.g. `/branding/logo.svg`) for the header/login logo. |
| `APP_LOADER_URL` | *(empty)* | URL or mounted path (e.g. `/branding/loader.svg`) for the fullscreen loading indicator. |
| `APP_FAVICON_URL` | *(empty)* | URL or mounted path (e.g. `/branding/favicon.svg`) for the browser tab & PWA favicon. |
| `APP_ENABLE_LIVE_TV` | `true` | Toggle the Live TV section. |
| `APP_ENABLE_DEMO` | `false` | Enable offline Demo mode on the login screen. |
| `APP_DEFAULT_LANG` | `es` | UI language (`es` or `en`). |

## 2. Custom CSS (`/custom.css`)
Mount a stylesheet at `/usr/share/nginx/html/custom.css` inside the container. It loads after `base.css` and can override any `--cooper-*` token or target `[data-cooper-region="..."]`:

```css
:root {
  --cooper-accent: #f59e0b;
  --cooper-bg: #070709;
}
```

## 3. Custom SVG Logo & Animated Loader
Mount your private SVG/PNG files under `/usr/share/nginx/html/branding/` (read-only volume or orchestrator file storage) and point `APP_LOGO_URL` / `APP_LOADER_URL` to them:

```yaml
volumes:
  - ./branding/logo.svg:/usr/share/nginx/html/branding/logo.svg:ro
  - ./branding/loader.svg:/usr/share/nginx/html/branding/loader.svg:ro
environment:
  APP_LOGO_URL: /branding/logo.svg
  APP_LOADER_URL: /branding/loader.svg
```

Self-contained SVGs with inline `<style>` `@keyframes` work out-of-the-box in `<img>` tags with zero JavaScript overhead and under 1 KB weight.

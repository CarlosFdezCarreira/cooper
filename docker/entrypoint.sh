#!/bin/sh
set -eu

# Strip trailing slash from upstream
UPSTREAM="$(printf '%s' "${JELLYFIN_UPSTREAM:-http://jellyfin:8096}" | sed 's:/*$::')"

# Render Nginx configuration once at startup (zero runtime overhead)
sed "s|__JELLYFIN_UPSTREAM__|${UPSTREAM}|g" \
  /etc/nginx/cooper.conf.template > /etc/nginx/conf.d/default.conf

json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g; s/</\\u003c/g; s/>/\\u003e/g'
}

to_bool() {
  case "$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')" in
    true|1|yes|on) printf 'true' ;;
    *) printf 'false' ;;
  esac
}

BRAND_NAME="$(json_escape "${APP_BRAND_NAME:-Cooper}")"
BRAND_TAGLINE="$(json_escape "${APP_BRAND_TAGLINE:-Lightweight cinema, series & Live TV}")"
ACCENT_COLOR="$(json_escape "${APP_ACCENT_COLOR:-#38bdf8}")"
LOGO_URL="$(json_escape "${APP_LOGO_URL:-}")"
LOADER_URL="$(json_escape "${APP_LOADER_URL:-}")"
FAVICON_URL="$(json_escape "${APP_FAVICON_URL:-}")"
ENABLE_LIVE_TV="$(to_bool "${APP_ENABLE_LIVE_TV:-true}")"
ENABLE_DEMO="$(to_bool "${APP_ENABLE_DEMO:-false}")"
DEFAULT_LANG="$(json_escape "${APP_DEFAULT_LANG:-es}")"

CONFIG_SCRIPT="<script>window.__COOPER_CONFIG__={\"brandName\":\"${BRAND_NAME}\",\"brandTagline\":\"${BRAND_TAGLINE}\",\"accentColor\":\"${ACCENT_COLOR}\",\"logoUrl\":\"${LOGO_URL}\",\"loaderUrl\":\"${LOADER_URL}\",\"faviconUrl\":\"${FAVICON_URL}\",\"enableLiveTv\":${ENABLE_LIVE_TV},\"enableDemo\":${ENABLE_DEMO},\"defaultLang\":\"${DEFAULT_LANG}\",\"apiBase\":\"/jf\"};</script>"

# Inject runtime config inline into index.html (0 extra HTTP requests)
COOPER_CONFIG_SCRIPT="$CONFIG_SCRIPT" COOPER_FAVICON_URL="${APP_FAVICON_URL:-}" awk '
BEGIN {
  cfg = ENVIRON["COOPER_CONFIG_SCRIPT"]
  fav = ENVIRON["COOPER_FAVICON_URL"]
}
{
  line = $0
  if (fav != "" && index(line, "href=\"/icons/icon.svg\"") > 0) {
    i = index(line, "href=\"/icons/icon.svg\"")
    line = substr(line, 1, i - 1) "href=\"" fav "\"" substr(line, i + 22)
  }
  idx = index(line, "<!--COOPER_CONFIG-->")
  if (idx > 0) {
    print substr(line, 1, idx - 1) cfg substr(line, idx + 20)
  } else {
    print line
  }
}' /usr/share/nginx/html/index.html.template > /usr/share/nginx/html/index.html

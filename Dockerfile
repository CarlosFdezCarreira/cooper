FROM node:22-alpine AS builder

WORKDIR /app
COPY package.json ./
RUN npm install

COPY tsconfig.json vite.config.ts index.html ./
COPY public ./public
COPY src ./src
COPY tests ./tests

RUN npm run typecheck && npm test && npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine

USER root
RUN mkdir -p /var/cache/nginx/cooper_images \
  && chown -R 101:101 /var/cache/nginx /etc/nginx/conf.d /usr/share/nginx/html

COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html
RUN cp /usr/share/nginx/html/index.html /usr/share/nginx/html/index.html.template \
  && chown 101:101 /usr/share/nginx/html/index.html.template

COPY --chown=101:101 docker/nginx.conf.template /etc/nginx/cooper.conf.template
COPY --chmod=755 docker/entrypoint.sh /docker-entrypoint.d/99-cooper-config.sh

USER 101
EXPOSE 8080

ENV JELLYFIN_UPSTREAM=http://jellyfin:8096 \
    APP_BRAND_NAME=Cooper \
    APP_BRAND_TAGLINE="Lightweight cinema, series & Live TV" \
    APP_ACCENT_COLOR=#38bdf8 \
    APP_LOGO_URL="" \
    APP_LOADER_URL="" \
    APP_FAVICON_URL="" \
    APP_ENABLE_LIVE_TV=true \
    APP_ENABLE_DEMO=false \
    APP_DEFAULT_LANG=es

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

# ADR 002: Runtime Configuration Injection via Nginx Entrypoint

- **Status:** Accepted
- **Context:** A single public GHCR Docker image must serve arbitrary self-hosted instances with different Jellyfin upstreams, brand names, logos, loaders, and feature flags.
- **Decision:** Inject `window.__COOPER_CONFIG__` inline into `index.html` at container startup (`docker/entrypoint.sh`) and proxy Jellyfin traffic through same-origin `/jf/`.
- **Consequences:** Zero extra HTTP round-trips on startup, zero CORS pain, and no rebuilds required to change branding or upstream URLs. Every new runtime setting must be wired through `types.ts`, `config.ts`, `docker/entrypoint.sh`, `Dockerfile`, and `.env.example`.

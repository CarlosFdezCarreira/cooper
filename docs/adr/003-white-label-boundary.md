# ADR 003: Strict White-Label Boundary

- **Status:** Accepted
- **Context:** Cooper is developed publicly under GPL-3.0 while being deployed privately in real homelabs with custom branding and media pipelines.
- **Decision:** Keep the public repository 100 % generic. Instance branding, custom animations, private domains, LAN/Tailscale IPs, and deployment secrets must never enter this repository.
- **Consequences:** Branding customization is always solved by adding generic, reusable extension points (e.g. `APP_LOGO_URL`, `APP_LOADER_URL`, `/custom.css`), enforced in CI by `scripts/check-hygiene.mjs`.

# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Cooper**, please do **not** open a public issue.
Instead, use GitHub's **Private Vulnerability Reporting** feature on this repository or contact the maintainer directly.

## Architecture Notes
- Cooper is a stateless frontend served by an unprivileged Nginx container (`:8080`).
- User Jellyfin tokens remain client-side; no user credentials are stored on the container.
- Always expose Cooper behind HTTPS (reverse proxy, Tailscale, or VPN) rather than plain HTTP on the open internet.

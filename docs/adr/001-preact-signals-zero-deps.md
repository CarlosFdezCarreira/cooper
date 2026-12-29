# ADR 001: Preact + Signals + Native CSS (Zero Heavy Dependencies)

- **Status:** Accepted
- **Context:** Cooper targets mobile PWAs, desktops, and low-powered smart TV browsers where startup time and memory footprint directly affect perceived quality.
- **Decision:** Use Preact 10, `@preact/signals`, TypeScript 5, and native CSS with custom properties (`--cooper-*`). Lazy-load `hls.js` exclusively inside the player view.
- **Consequences:** Initial JS stays under 50 KB gzip, builds complete in seconds, and CSS customization works natively via `/custom.css` without a build step. Contributors must not add React, runtime CSS frameworks, or monolithic UI component libraries.

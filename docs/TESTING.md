# Testing & Offline Verification

Cooper's test suite is designed to run **completely offline** with zero dependency on a live Jellyfin server.

## Running Checks
```bash
npm run check           # Full harness: typecheck + test + build + bundle gate + hygiene gate
npm test                # Vitest unit tests only
npm run typecheck       # TypeScript strict check
npm run check:bundle    # Verify initial JS < 50 KB gzip and hls.js lazy isolation
npm run check:hygiene   # Verify no private IPs, secrets, or personal deployment leaks
```

## Conventions for Unit Tests
- Keep domain logic pure (mappers in `src/core/api/jellyfin.ts`, source parsers in `src/core/mediaSources.ts`, config parsing in `src/core/config.ts`, navigation math in `src/core/navigation/spatialNav.ts`).
- Place tests in `tests/*.test.ts`.
- Use anonymized JSON fixtures in `tests/fixtures/` when testing Jellyfin payloads so real-world edge cases (duplicate Live TV channels, multi-source external streams, controllable remote sessions, EPG timing) are permanently covered without exposing private server data.

## Visual Testing Without Jellyfin
Start the dev server (`npm run dev`) or a container with `APP_ENABLE_DEMO=true` and enter Demo mode to exercise Home, Catalog, Detail, Source Picker, Live TV, Search, Cast modal, and Player views locally.

---
name: add-feature
description: Use when adding a new UI feature slice or Jellyfin integration to Cooper.
---

# Adding a Feature Slice to Cooper

Follow these conventions to keep Cooper lightweight, modular, and themeable:

1. **Create a vertical slice** under `src/features/<feature-name>/`.
2. **Keep API & mapping pure:** Add Jellyfin REST helpers and pure data mappers in `src/core/api/jellyfin.ts`, add demo fallback data in `src/core/api/mock.ts`, and expose the unified call in `src/core/api/index.ts`.
3. **Use `@preact/signals` for shared state:** Add signals in `src/core/state/store.ts` (or a dedicated store file if playback-related).
4. **Style with `--cooper-*` tokens:** Place styles in `src/ui/base.css` using tokens from `src/ui/tokens.css`, add `data-cooper-region="<name>"` on top-level containers, and ensure `:focus-visible` works with keyboard/TV D-Pad.
5. **Icons:** Add inline SVG icons in `src/ui/icons.tsx` (never import external icon fonts/packages).
6. **Heavy libraries:** If a feature needs a large library, load it via dynamic `import()` so the initial bundle stays under 50 KB gzip.
7. **Tests & Fixtures:** Add unit tests in `tests/` (using anonymized fixtures in `tests/fixtures/` when parsing Jellyfin payloads).

## Verification
- Run `npm run check` (`typecheck`, `test`, `build`, `check:bundle`, `check:hygiene`).
- Visually verify in Demo mode (`APP_ENABLE_DEMO=true`) across desktop and mobile viewports.

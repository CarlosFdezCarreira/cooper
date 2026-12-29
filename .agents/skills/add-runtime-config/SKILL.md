---
name: add-runtime-config
description: Use when adding a new runtime environment variable (APP_*) to Cooper so it flows cleanly from Docker to window.__COOPER_CONFIG__ and TypeScript.
---

# Adding a Runtime Configuration Variable to Cooper

Every runtime setting must be wired through all **6 places** below so Docker deployments, local dev, TypeScript, and docs stay in sync:

1. **`src/core/types.ts`** — Add the typed field to `CooperConfig`.
2. **`src/core/config.ts`** — Add a safe default to `DEFAULT_CONFIG` and parse/sanitize `injected.<field>` inside `loadConfig()`.
3. **`docker/entrypoint.sh`** — Read the `APP_*` env var (escaped with `json_escape` or `to_bool`) and include it in `CONFIG_SCRIPT`.
4. **`Dockerfile`** — Declare the default `ENV APP_*="..."` in the Nginx runtime stage.
5. **`.env.example`** — Document the variable with a generic example value.
6. **`docs/THEMING.md`** — Add a row to the Runtime Environment Variables table.

## Verification
- Add or update a unit test in `tests/` validating `loadConfig()` fallback and sanitization.
- Run `npm run check` and confirm zero errors.

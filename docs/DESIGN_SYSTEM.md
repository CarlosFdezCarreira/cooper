# Cooper Design System

Cooper follows an ultraminimalist dark-cinema aesthetic: artwork and typography take priority over chrome.

## Color Tokens (`src/ui/tokens.css`)
All colors are exposed as `--cooper-*` CSS custom properties so `/custom.css` can theme any surface without rebuilding:
- **Canvas & Surfaces:** `--cooper-bg` (`#080A0F`), `--cooper-surface-lowest` (`#05070B`), `--cooper-surface-low` (`#10141D`), `--cooper-surface-container` (`#161B26`), `--cooper-surface-high` (`#1E2534`), `--cooper-surface-highest` (`#283144`).
- **Typography & Borders:** `--cooper-text` (`#F5F7FA`), `--cooper-text-muted` (`#9CA3AF`), `--cooper-outline` (`#6B7280`), `--cooper-outline-variant` (`#262D3D`).
- **Actions & Status:** `--cooper-primary` (`#FFFFFF`), `--cooper-on-primary` (`#080A0F`), `--cooper-accent` (`#38BDF8`, overridable via `APP_ACCENT_COLOR`), `--cooper-live` (`#EF4444`), `--cooper-ok` (`#34D399`), `--cooper-loader-color` (`#E5E7EB`).

## Typography & Layout
- **Display / Headings:** `"Plus Jakarta Sans", system-ui, -apple-system, sans-serif` (`--font-display`).
- **Body / Controls:** `"Inter", system-ui, -apple-system, sans-serif` (`--font-body`).
- **Max content width:** `1440px` (`--max-w`), fluid horizontal margin `clamp(16px, 3.5vw, 48px)` (`--page-margin`).
- **Motion:** `--dur-state: 200ms`, `--dur-surface: 260ms`, `--ease-standard: cubic-bezier(0.2, 0, 0, 1)`. Respect `prefers-reduced-motion`.

## UI Rules for Contributors & Agents
1. **Clean artwork:** Movie and series cards (`2:3` aspect ratio) must stay badge-free. Progress bars appear only on *Continue Watching* (`16:9` backdrops) and Live TV cards.
2. **Inline SVG icons only:** Add new icons to `src/ui/icons.tsx` (24×24 viewBox, `currentColor`). Do not pull in icon fonts or icon libraries.
3. **Theme hooks:** Preserve `data-cooper-region="..."` attributes on major layout sections (`topbar`, `hero`, `rail`, `detail`, `live`, `player`, `mobile-nav`).
4. **Accessible focus:** Every button, card, and nav item must show a high-contrast `:focus-visible` ring for keyboard and TV remote navigation.
5. **Generic brand components:** `Brand.tsx` and `BrandLoader.tsx` must stay neutral; custom logos and animated loaders are always provided via `APP_LOGO_URL` and `APP_LOADER_URL`.

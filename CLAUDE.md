# Sightline — Biletix concept (unofficial, all data is demo data)

## Stack (decided — do not change)

Vue 3 (<script setup>, Composition API) · Vite · TypeScript strict · Pinia · vue-router ·
GSAP · Vitest · Playwright · plain CSS with tokens as CSS variables.
v2 renderer: plain three.js + postprocessing (no TresJS), lazy-loaded.

## Source of truth

- design/: immutable handoff from Claude Design. engine.js is the logic oracle in tests;
  venue-geometry.json is the only venue data. Never edit; excluded from lint and format.
- docs/plan.md (v1), docs/plan-v2.md (v2), docs/decisions.md (ADRs),
  docs/v2-visual-spec.md (its "Overrides" section wins), docs/v2-backlog.md.

## Architecture

- src/engine/: framework-free TS. No Vue imports, no DOM in logic modules. render/ draws 2D.
- src/renderer3d/: WebGL adapter behind the MapView/SeatView interface. No Vue imports.
- The engine stays outside Pinia (markRaw singleton via useEngine()).
- src/stores/ (flow, ui), src/features/*, src/components/, src/composables/, src/copy.ts.
- Routes: / · /mekan · /ozet · /onay. /dev/* only in dev.

## Rules

- Logic parity with design/engine.js stays exact; intended differences are listed in ADRs.
- Human words in the UI; metres/degrees only behind "Detaylar". Groups never split across sections.
- Prices on the venue overview stay visible and include the service fee.
- Animate transform/opacity only; every animation has a prefers-reduced-motion path.
- Ribbon "Bağımsız konsept · Biletix ile bağlantılı değildir · Demo veriler" on every screen;
  plain-text wordmark, no official logo. Site stays noindex.
- Brand layer (ADR-21): colours and font in src/styles/brand.css and render/palette.ts, brand
  words in src/brand.ts. No colour literals in components or views.
- Budgets: initial JS ≤ 250 KB gzip; three must never enter the initial graph.
- One feature per branch and PR; conventional commits; one fix per commit with a test.
- Wrap commit bodies at 72 characters.
- No personal names in docs, ADRs, commits or PR text; write decisions neutrally.
- Edit existing files with focused diffs. After each task run type-check, lint, format:check,
  unit tests (and e2e when UI changed) and summarize in 5 lines.

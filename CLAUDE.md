# Sightline — Biletix concept (unofficial, all data is demo data)

## Stack (decided — do not change)

Vue 3 (<script setup>, Composition API) · Vite · TypeScript strict · Pinia · vue-router ·
GSAP · Vitest · Playwright · plain CSS with tokens as CSS variables.

## Source of truth

- design/: immutable handoff from Claude Design. engine.js is the logic oracle in tests;
  venue-geometry.json is the only venue data. Never edit; excluded from lint and format.
- docs/plan.md (v1), docs/plan-v2.md (v2), docs/decisions.md (ADRs),
  docs/v2-visual-spec.md (its "Overrides" section wins), docs/v2-backlog.md.

## Architecture

- src/engine/: framework-free TS. No Vue imports, no DOM in logic modules. render/ draws 2D.
- The engine stays outside Pinia (markRaw singleton via useEngine()).
- src/stores/ (flow, ui), src/features/*, src/components/, src/composables/, src/copy.ts.
- Routes: / · /mekan · /ozet · /onay. /dev/* only in dev.

## Rules

- Logic parity with design/engine.js stays exact; intended differences are listed in ADRs.
- Human words in the UI; metres/degrees only behind "Detaylar". Groups never split across sections.
- Prices on the venue overview stay visible and include the service fee.
- Animate transform/opacity only; every animation has a prefers-reduced-motion path.
- Ribbon "Bağımsız konsept · Biletix ile bağlantılı değildir · Demo veriler" on every screen;
  plain-text wordmark, no official logo.
- The site is indexed (ADR-23): the title and description say it is an independent concept; no
  Event, Offer or Product structured data.
- Brand layer (ADR-21): colours and font in src/styles/brand.css and render/palette.ts, brand
  words in src/brand.ts. No colour literals in components or views.
- Budgets: initial JS ≤ 250 KB gzip.
- The renderer is Canvas 2D only; see ADR-16 before proposing WebGL.
- One feature per branch and PR; conventional commits; one fix per commit with a test.
- Wrap commit bodies at 72 characters.
- No personal names in docs, ADRs, commits or PR text; write decisions neutrally.
- Edit existing files with focused diffs. After each task run type-check, lint, format:check,
  unit tests (and e2e when UI changed) and summarize in 5 lines.
- For small changes, run only the affected e2e tests locally and let CI run the rest. Run
  the full suite in all three browsers only for large changes or when asked.
- The baselines workflow also regenerates view-D7-4, view-F11-4, view-H11-12,
  view-pit-0-5 and view-D7-4-lines with tiny differences within the limit. Don't commit
  these unless the drawing really changed.

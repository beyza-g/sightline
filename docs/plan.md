# Sightline build plan

Rebuild the `design/` prototype in Vue 3, Pinia and TypeScript. Logic matches it exactly; visuals match within a tolerance. Decisions are recorded in [decisions.md](decisions.md); the ADR numbers below refer to it.

**Workflow.** Each session is one feature branch (`feat/s2-engine-logic`, …) and one PR into `main`, with conventional commits. From session 4 on, CI must pass and a Vercel preview is attached to every PR.

## 1. engine.js → src/engine

`index.ts` exposes `createVenueEngine(geometry)` with the prototype's API. The math stays the same, and carried-over quirks are marked `TECH-DEBT(ADR-6)`. Logic modules never touch the DOM.

| Module | From engine.js |
|---|---|
| `types.ts` | Seat, Row, Section, Group, Place, View, Camera (from the JSDoc typedefs) |
| `math.ts` | clamp, lerp, easeInOutCubic, `DEG = 57.3` (and 57.2958 in the map's arcPoints), formatPrice, prefersReducedMotion, seeded `createRandom(7)` |
| `venue.ts` | Geometry copy, links from seats to rows and sections, `section.bounds`, PIT_BOUNDS, categoriesById |
| `sight.ts` | blockers, segmentHitsBox, lineOfSight, describeView with its cache |
| `groups.ts` | isBookable, makeGroup, groupAt, fitGroup, allGroups with its cache, nearestGroup, standingGroup, recommend |
| `moves.ts` | stepSideways (with the Sağ Yan flip), stepRow, moveGroup, placeLabel, compareList, compareDifferences, priceBreakdown, journeyCamera |
| `scene.ts` | pitCrowd, crowd, then trees, from **one** random stream in that order |
| `images.ts` | IMAGE_KEYS, CROWD_SPRITES, loadImages, imageSettled, whenReady, makeCanvas, makeHeadMips (one instance per engine) |
| `render/figures.ts`, `render/screenFeed.ts` | drawFigureSprite, bandFigures, drawScreenFeed |
| `render/project3d.ts` | toCamera, toScreen, clipNear, tracePath, drawTriangle, drawTexturedQuad, drawSegment (moved out of renderView) |
| `render/view.ts` | renderView, layers 1–7 |
| `render/plan.ts` | drawPlan |
| `render/map.ts` | MapView.draw: trees, pit, stage, terraces, seats, capsules, tooltip, labels |
| `SeatView.ts` | Camera tween, line opacity, DPR sizing, destroy |
| `MapView.ts` | overview, target, fly, projection, sectionAt, seatAt, pitPointAt, hover, click, pointer, wheel and drag input, set, destroy |

## 2. Components and stores

**Stores.**
- `useFlowStore` holds the spec §3 model: step, N, asked, sectionId, selection, lines, details, suggestions, compare, message, changed. Actions: pick, setSize (refit or move, then a toast), move, openSection, reset (keeps `lines`).
- `useUiStore` holds isMobile (≤760), isNarrow (≤1180) and reducedMotion, all measured from the container width (ADR-4).
- The engine stays outside Pinia: `useEngine()` returns a `markRaw` singleton. Groups go into state as `markRaw` or `shallowRef` (ADR-2).

**Routes.** `/` Event, `/mekan` Venue, `/ozet` Summary, `/onay` Confirmation. Opening `/ozet` or `/onay` without a selection redirects to `/mekan`.

- **App:** AppRibbon and RouterView.
- **Event (flow, ui):** SiteHeader, EventHero (photo, name, cut-out, facts), StickyBar, TimelineStory (TimelineStep ×4, TrackLine), PreviewScene (SeatViewCanvas), PracticalAnswers.
- **Venue (flow, ui):** VenueHeader (Back, Breadcrumb, GroupSizeStepper), GroupSizeDialog, VenueMap, MapKey, SeatLegend, KeyboardSectionList, BottomActions, AppToast, SeatPanel (SeatViewCanvas, PlanInset, LinesToggle, StepButtons, RatingChip, ViewChips, DetailsLine, TotalPrice), SuggestionsSheet (SuggestionCard ×3), CompareOverlay (CompareColumn ×≤3).
- **Summary (flow):** TicketCard (SeatViewCanvas, PlanInset, ViewChips, HoursRow, PriceSplit). **Confirmation (flow):** DemoTicket.
- **Shared:** AppButton, RatingChip, ViewChips (with the 1500 ms "changed" flash), SeatViewCanvas (props: place, duration, showLines, thumb), PlanInset (480 ms ease-out cone), `useFocusTrap` (dialog, panel, sheet, compare).

## 3. Rendering

- **Canvas 2D for the map, preview and inset, as in the engine (ADR-1).** No SVG: 2,012 seats, about 1,000 head sprites and textured quads redraw on every camera frame. SVG only for DOM icons.
- **Layering.** Canvas at z 0, then DOM overlays in the spec order: legend 3, header and actions 4, panel 5, toast 6, suggestions 7, dialog 8, compare 9. A ResizeObserver measures the panel and the header and passes them as `MapView.set({ insets })`, so the camera centres on the visible part of the map.
- **Performance.**
  - Keep the DPR caps: preview 1.6, thumbnails 1.5, map and plan 2.
  - rAF runs only while something moves. Hover redraws only when the ghost or section key changes.
  - Keep the per-state batched seat paths, head mipmaps and the view and group caches.
  - Suggestion and compare thumbnails draw once.
  - An IntersectionObserver pauses the scroll-scene preview when it is off screen.
  - Every wrapper calls `destroy()` on unmount.
  - Budget: initial JS < 250 KB gzip; Lighthouse performance ≥ 90 at 1440 and 390 wide. The engine and the venue route are lazy-loaded.
- **GSAP animates the DOM only (ADR-5).** ScrollTrigger drives the timeline value `c` and the `journeyCamera` progress. GSAP also moves the panel, sheet, sticky bar and ticket landing, and `gsap.matchMedia` handles reduced motion. Canvas cameras keep the engine's own rAF easing.
- **Section labels (decided gap 2).** Sections with restricted seats on sale (A, C, D, E, F, K, L, R) add a line "Kısıtlı {restrictedPrice}'den", e.g. "Kısıtlı 1.150 ₺'den" on F. The label grows by one line; the mobile size has to be designed for it.

## 4. Risks and parity checks

| Risk | How to verify |
|---|---|
| The TS port drifts numerically (DEG rounding, random order) | **Exact.** `design/engine.js` is the vitest oracle (ADR-3): §8 tables, counts 2012/810/278/12/912 (ADR-13), and a sweep of every seat × N 1–8 through fitGroup, describeView, moveGroup, recommend, compareList. Checked: the file imports in Node with no shim. Browser APIs are only used inside the drawing code, and `matchMedia` is already in a try. Oracle tests run with `@vitest-environment node`. |
| The drawings differ | **Tolerant.** Playwright draws oracle and port for 12 key cameras in Chromium, after Archivo loads. The pass rule is pixelmatch `threshold: 0.1` with ≤ 0.05% differing pixels. pixelmatch is a new dev dependency. The cameras: map overview desktop and mobile; map section D with a selection; map section P with a standing point; views of the 5 §8 reference places; D7-4 view with Çizim on; plan inset D7-4 and L4-6. Overview baselines are re-recorded after the label change (intended difference). |
| Vue proxies break identity checks (`g !== mostAlike`, `group.section !== section`) and slow things | `markRaw`/`shallowRef`; a unit test that `isReactive(selection)` is false. |
| rAF or ResizeObserver leaks on unmount or HMR | An e2e test checks that no frames are scheduled after the flow. |
| Breakpoints use container width (`cqw`), not the window | CSS container queries, mirrored in the ui store. |
| Turkish casing of i and İ | `lang="tr"` on `<html>`. |
| Image licences are not recorded, and the project imitates a brand | Blocks publishing, not building (task P below). The ribbon and the plain-text wordmark appear on every screen, with no logo. |

DOM UI is checked against `design/screens` at 1440×900 and 390×844.

## 5. Sessions 2–8

| # | Scope | Acceptance criteria |
|---|---|---|
| 2 | Engine logic port: types, math, venue, sight, groups, moves, scene | The §8 tables pass, the oracle sweep matches exactly for N 1–8, tests run in Node, and `type-check` and `lint` are clean. Quirks carry `TECH-DEBT(ADR-6)`. |
| 3a | Preview rendering: images, figures, screenFeed, project3d, view, plan, SeatView, and the parity harness | The view and plan cameras pass the tolerant check, and no frame is still scheduled after `destroy()`. |
| 3b | Map rendering and input: render/map, MapView (camera, hit tests, pointer, wheel, drag) | The map cameras pass the tolerant check. Hit-test unit tests: label, terrace, pit and seat picks return the same results as the oracle at fixed cameras. |
| 4 | Shell: CSS-variable tokens, Archivo, ribbon, router and guards, stores, shared components, container breakpoints. Tooling: GitHub Actions on PR (type-check, lint, unit, e2e), conventional commits enforced (commitlint), Vercel preview deploys, performance budget check in CI | Store tests cover §3 (reset keeps `lines`). The ribbon shows on every route, and the layout switches at 1180 and 760. CI is required on `main`. A PR gets a preview URL. The build fails if initial JS ≥ 250 KB gzip. Lighthouse CI runs at 1440 and 390, target ≥ 90. |
| 5 | Venue map flow: header, size dialog, map, key and legend, toasts, §7 edge cases, Esc, arrows, wheel and drag, restricted prices on labels | Matches states 03–07 and artboard 5, except the agreed label line. E2e: N=3 on D7-4 shows "D Blok, sıra 7, koltuk 3–5", B shows the sold-out toast, and raising N moves the group with a toast. Labels show "Kısıtlı … 'den" only on A, C, D, E, F, K, L, R. **A11y:** the keyboard section list includes the standing area; a first seat can be chosen by keyboard (arrow keys over seats in the open section, Enter places the group); the size dialog traps focus and returns it on close; the map, the list, the stepper and the toasts have screen-reader labels from copy-tr.md; toasts are announced (`aria-live`). |
| 6 | Seat panel, suggestions, compare | Matches states 08, 09, 12 and artboards 3 and 6. Steps are disabled at row and section ends, the changed chip flashes, and the compare drop rule holds. **A11y:** arrow keys move the selected group; focus moves into the panel, sheet and compare when they open and returns to where it was on close; sheet and compare trap focus; Esc closes one layer at a time (compare → suggestions → overview); previews carry their alt text ("{yer} konumundan sahne görünümü: {etiketler}"); step and Çizim buttons expose disabled and pressed states. |
| 7 | Event page, summary, confirmation | Matches states 01, 02, 10, 11 and artboards 4 and 7. The sticky bar appears at 70%, 7.350 ₺ splits into 6.909 + 441, "Yeri değiştir" keeps the group and the zoom, and reduced motion is respected. |
| 8 | Hardening: axe audit and fixes, Detaylar suffix, loading state, performance pass, README. Gap 1 decided: angle-only "Kısıtlı" seats get the restricted price (ADR-13). | axe reports no serious or critical violations on every route at both viewports. The full flow passes e2e at both viewports. Each fix lands as its own commit with a test. Logic parity stays exact; visual parity stays within tolerance except listed, intended differences. |
| P | Before publishing: asset licensing | Every image in `design/assets.md` is either replaced with a clearly licensed one or credited (author, source link, licence) in `ASSETS-LICENSE.md`. Archivo's OFL is listed there too. No public deploy before this is done. |

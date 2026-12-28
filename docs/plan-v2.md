# Sightline v2 plan: the cinematic renderer

v2 changes how the venue is drawn, following [v2-visual-spec.md](v2-visual-spec.md) (its Overrides win). Logic, flows and copy stay as in v1.0.0, apart from the cache fix (§0) and the backlog items (§6). For the renderer, only `render/`, the wiring in `index.ts` and the camera timing in `MapView.ts` change in `src/engine`. Stage A ships on its own, then the backlog. Stage B is stopped (ADR-16): the renderer stays Canvas 2D. The stack and architecture rules are in [CLAUDE.md](../CLAUDE.md) and are not repeated here.

## Releases

Sessions U1 and U2 and the v1.2.0 row are replaced by [plan-v1.2.md](plan-v1.2.md).

| Release | Contents                                              | Tagged after |
| ------- | ----------------------------------------------------- | ------------ |
| v1.0.1  | View cache fix (§0)                                   | session 0    |
| v1.1.0  | Stage A (§1)                                          | session 3    |
| v1.2.0  | Backlog sessions U1 and U2 (§6)                       | session U2   |
| v1.3.0  | New mark and demo ticket (Brand items of the backlog) | PR #38       |
| v1.4.0  | Open items of the [backlog](v2-backlog.md)            | open         |
| v2.0.0  | Stage B, WebGL behind `auto` (§2)                     | stopped      |

Stage B was stopped after session B1 and a look test, and none of its code is in `main` (ADR-16).

## 0. v1.0.1: view cache fix

First, in its own PR. The `describeView` cache key in `sight.ts` ignores `visibleShare` (ADR-6, ADR-13), so two places at the same point can share a view: a picture or chip can then disagree with the seat.

- **Fix:** add `visibleShare` to the key and remove the `TECH-DEBT` mark.
- **Test:** its own unit test, failing before the fix: two places at one point with different `visibleShare` get different views, in either call order.
- **ADR-15:** records the change and the oracle expectation. `design/engine.js` stays unchanged; the oracle tests compare against its result with a cold cache. Any parity camera that changes is listed there.

## 1. Stage A: 2D grade

- **`render/palette.ts` (new):** spec §3 colours with contrast and saturation already applied, since 2D has no tone mapping; the deep background and venue shadows keep the spec's values, so the navy does not turn near-black. The oracle reads `venue-geometry.json`, so its colours stay; `MapKey.vue`, `SeatLegend.vue` and `tokens.css` get the new ones.
- **`render/map.ts`:** `drawGround` (navy, warm practicals), `drawStage` (warm key; blue, cyan, amber and magenta beams; haze), `drawTerrace` (concrete, lit step edges, stairs in the aisles), `drawDesk` (solid structure), `drawSeats`. Vignette and grain go under the labels, capsule and tooltip.
- **Seats:** zoomed in, a pre-drawn sprite with pan, back and shadow. On the overview they are a few pixels wide, so they stay batched paths with a highlight. Sold seats are desaturated and folded up. The restricted and wheelchair shapes stay.
- **`render/view.ts`:** layers 1 (sky), 3 (stage), 4 (beams, haze), 5 (warm rim on heads and towers) and 6 (vignette, grain). Layer 7, "Çizim", is unchanged.
- **`render/post.ts` (new):** bloom on stage and LED only, by scaling down and up. Grain is one static tile with its own random seed (ADR-6 fixes the scene's).
- **Side screens, LED wall and `stage-textures`:** regraded to LED blue and warm white; the band is photo cut-outs (ADR-20).

## 2. Stage B: 3D seat view and map (stopped)

> **Stopped: no-go for 3D.** Session B1 and a look test of two seats were done. Sessions B2 to B6 are dropped, and the seat view and the map stay in Canvas 2D. [ADR-16](decisions.md) has the measurements and the reasons. The two backlog items planned here, the cone line (B2) and the README GIF (B6), move to v1.4.0. The rest of this section, and the 3D parts of §4 and §5, are kept as a record and are no longer planned.

Revised after v1.3.0 to fit the code of that release.

### Outdated in the old Stage B

| Old text                                     | Why it no longer holds                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| LED loop as a 900 KB video                   | The wall is drawn by code (ADR-20). `drawLed` feeds a canvas texture, with no new asset                                                                |
| The adapter swaps `drawMap` and `renderView` | `drawMap` also makes the hit areas and draws the labels. It must first be split into hits, scene and overlay                                           |
| Seats come before the seat view look         | The 2D seat view draws no seats: every place holds a person. The real load is up to 2,632 heads, so the spike needs a plain crowd                      |
| ACES over everything, spec §3 seat colours   | ADR-21 colours are final, and tone mapping would shift them. They are now checked by measurement                                                       |
| 3D chunk limit of 220 KB                     | Now 180 KB. The libraries alone measured 159 KB, which leaves about 21 KB for our code                                                                 |
| 3D on `/mekan` only                          | Desktop summary and ticket also get 3D stills                                                                                                          |
| Tests carry over unchanged                   | `.map canvas` would match two canvases, the contrast test reads only the 2D canvas, and the idle test counts only frames from `MapView` and `SeatView` |
| Motion table, sessions U1 and U2             | Shipped (ADR-17, ADR-19)                                                                                                                               |

Still valid: `three` stays at 0.187, because `postprocessing` 6.39.6 needs a version below 0.188.

### Rules for every session

- **Fixed:** engine logic, data, prices, copy and flows. `VITE_RENDERER` stays `2d` until session B6; `?render=3d` turns 3D on.
- **Structure:** a small interface in `src/engine/render/`, implemented in `src/renderer3d/` and loaded with `import()`. WebGL sits behind and is `aria-hidden`. The 2D canvas stays in front with input, labels, selection, cone and "Çizim".
- **Cameras:** both are pinhole cameras with a shifted lens, so WebGL gets the same projection and hit tests do not change.
- **Obstructions:** meshes are built from `createBlockers()` in `sight.ts`. Towers must look solid (they hide part of the stage from 560 seats). So must the crew area at the desk: for 35 seats it alone hides part of the stage. A check of all 2,012 seats found no stage point hidden by the terraces or by 0.9 m chair backs.
- **When 3D loads:** 2D always draws first. On an eligible desktop the chunk is preloaded and the scene is built when the browser is idle, after `/mekan` is interactive, so it is normally ready before the first selection. If it is ready later, 2D changes to 3D only while the view is at rest (no camera move, drag or LED play), with a 200 ms cross-fade.
- **Always 2D:** the event page, widths up to 760 px, coarse pointers, reduced motion, data saver, and no hardware WebGL2.
- **Done when:** type-check, lint, format, unit, e2e and 2D baselines pass. 2D pixels change only for the cone line (session B2).

### Order

Three points shape the order:

1. The plain crowd and a basic return to 2D are part of the spike.
2. Stills are a session of their own, after the look is approved.
3. The map is optional: no other session depends on it.
4. There are two points to stop: the numbers after B1 and the look after B2.

**B1 → B2 → B3 → (B4) → B5 → B6**

### Sessions

#### B1. Spike: the seat view in WebGL (Opus)

- **Goal:** adapter, layered canvas, terraces, instanced seats, boxes and a plain crowd in the panel. The same scene is also drawn from the map's overview camera on a dev page, to judge the map.
- **Files:** `src/renderer3d/` (new), `SeatView.ts`, `engine/index.ts`, `useEngine.ts`, `SeatViewCanvas.vue`, `DevView.vue`, `check-bundle-size.mjs`, `package.json`, ADR-16.
- **Tests:** projection against `createShot`; mesh boxes equal `createBlockers()`; the initial bundle has no `three`; on an eligible desktop the chunk loads and the scene is built without a selection, and only after `/mekan` is interactive; a scene that is ready during a move waits, and is swapped in with the cross-fade once the view rests; import failure, no WebGL2 and a lost context each return to 2D.
- **Accepted when:** the numbers below are in ADR-16, with one verdict for the panel and one for the map.

| Measure (Apple M4, 1440×900)                                           | Go                                                                                                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Work per frame during a move, at device pixel ratio 2, 95th percentile | CPU ≤ 8 ms and GPU ≤ 8 ms, measured separately; for the map verdict, with both canvases live                                                                        |
| 3D chunk, gzip                                                         | ≤ 180 KB, with the bloom and depth of field code of B2 and B5 in the build, even if switched off. If over, try our own bloom and blur without `postprocessing` once |
| Added memory (heap, buffers, textures)                                 | ≤ 150 MB, and back to the start after 10 open and close cycles                                                                                                      |
| Projection error                                                       | ≤ 0.5 px                                                                                                                                                            |

The CPU time includes the 2D overlay. The GPU time comes from timer queries, because the frame interval alone hides how much room is left. The 8 ms leave room for the look of B2 and for weaker laptops. Between 8 and 16.7 ms the numbers are reported and the verdict is decided by hand; above 16.7 ms it is a no-go. From B2 to B6 the limit is 16.7 ms, measured in the same way.

| Verdict     | What follows                                                               |
| ----------- | -------------------------------------------------------------------------- |
| Both go     | All sessions                                                               |
| Panel only  | Skip session B4. The map stays 2D; v2.0.0 ships 3D in the panel and stills |
| Panel no-go | Stop. 2D stays, and ADR-16 says why                                        |

- **To approve:** the verdict, and 2D beside 3D for D7, L4 and the overview (geometry only, not the look).

#### B2. The look of the seat view (Opus)

- **Goal:** four lights without shadow maps, haze, beams, concrete, LED texture, lit crowd, bloom on stage and LED only. The LED still plays for 5 s and then holds.
- **Crowd:** no head may hide a stage point that `lineOfSight` calls visible, from a seat or from the standing area. Standing eyes are at 1.62 m and the heads around them at 1.63 to 1.83 m, so the renderer lowers or leaves out the heads in the way. The crowd data does not change.
- **Backlog:** remove the dashed centre line from the mini map (`plan.ts`), as its own commit with two new `plan-*` baselines.
- **Files:** `src/renderer3d/` (lights, materials, crowd, post), `palette.ts`, `led.ts`, `plan.ts`.
- **Tests:** the "stage is brightest" and "wall is darker than the key light" checks, now also in 3D; with the crowd drawn, at sample seats and standing places, the 36 stage points are hidden exactly where `lineOfSight` says; no frames when idle.
- **Accepted when:** front, far, side and blocked views clearly differ; each blocked view shows the blocker its chip names; the 16.7 ms, chunk and memory limits hold.
- **Go/no-go:** side by side, 3D must look clearly better than 2D for front, far, side and blocked seats. One round of fixes is allowed. If it is still not better, Stage B stops: 2D stays the default, B3 to B6 are dropped, and ADR-16 says why. The mini map change ships either way.
- **To approve:** the go/no-go; the panel at 1440 for D7, H11, F11, L4, standing, a tower-blocked seat and a desk-blocked seat, each beside 2D; the mini map.

#### B3. Stills (Sonnet; starts after the session B2 look is approved)

- **Goal:** suggestion cards, Compare, summary and ticket show the same 3D picture as the panel, on desktop. One shared offscreen context draws each picture once and copies it. Summary and ticket use 3D only when it is already loaded; after a reload they show 2D.
- **Files:** `src/renderer3d/stills.ts` (new), `SeatViewCanvas.vue`, `SuggestionCard.vue`, `CompareColumn.vue`, `TicketCard.vue`, `DemoTicket.vue`.
- **Tests:** at most three WebGL contexts (two without the 3D map); one draw per place and size; a reload on `/ozet` does not load `three`.
- **Accepted when:** a place looks the same from card to ticket, and no picture is empty while 3D loads.
- **To approve:** suggestions, Compare, summary and ticket at 1440.

#### B4. The map in 3D (Opus; only if the map is a go)

- **Goal:** overview, sections, all seat states, hover and selection. First split `drawMap` with no pixel change, then add the WebGL scene. Labels, prices, capsule, tooltip and cone stay in 2D, and the cone has no line inside.
- **Files:** `render/map.ts`, `MapView.ts`, `VenueMap.vue`, `src/renderer3d/map.ts` (new), `e2e/venue.spec.ts`, `e2e/contrast.spec.ts`.
- **Tests:** `sectionAt`, `seatAt` and `pitPointAt` give the same answers in 2D and 3D over a grid of points; 2,012 instances at their JSON positions; contrast measured on both layers combined.
- **Accepted when:** states are readable in greyscale; category colours are within ΔE 5 of `palette.ts`; ≤ 100 draw calls; the 16.7 ms, chunk and memory limits hold with map and panel live.
- **To approve:** overview, section C open, D with a selection and cone, a hover, and the standing area, each beside 2D.

#### B5. Camera flights (Opus)

- **Goal:** on the first selection of a page load, the panel's view starts high above the venue and lands at the seat. It plays in the panel only, so it works with a 2D map.
- **Rules:** at most 1.2 s. Any click, key or new seat choice skips to the end and still does its own job. Rating, price and buttons work from the first frame. There is no flight after a reload with a saved seat, or when 3D is not ready yet.
- **Unchanged:** seat to seat stays 480 ms, or 700 ms across sections; the map keeps its ADR-17 times. Depth of field runs only while the camera moves.
- **Files:** `SeatView.ts`, `SeatViewCanvas.vue`, `SeatPanel.vue`, `src/renderer3d/` (post), ADR-17.
- **Tests:** plays once; each way of skipping; "Devam et" works during the flight; reduced motion jumps; a settled view has no blur.
- **Accepted when:** the last frame equals the settled view, and CPU and GPU each stay ≤ 16.7 ms per frame with blur on.
- **To approve:** a screen recording of the flight and of a seat step, plus stills at 0, 0.6 and 1.2 s.

#### B6. Quality, baselines and release (Opus; two PRs)

- **PR A, hardening:** slow frames drop blur, then resolution, then bloom, then return to 2D. `auto` follows the "always 2D" list. Add `@3d` baselines for 8 cameras (5 without the 3D map), 1% limit, still LED, no grain.
- **PR B, release:** default to `auto`, record `docs/hero.gif` again (backlog), update the README, tag v2.0.0.
- **Files:** `src/renderer3d/quality.ts` (new), `useEngine.ts`, `e2e/visual/`, `playwright.config.ts`, README, ADR-16.
- **Tests:** forced slow frames end in 2D; context loss during a flight and on the map; e2e and axe in both modes; mobile never requests the 3D chunk.
- **Accepted when:** all budgets hold and Lighthouse is ≥ 90. PR B starts only after the 3D baselines are approved.
- **To approve:** every 3D baseline, the 390 px screens (unchanged) and the new GIF.

### Main risks

- **Chunk size:** 21 KB for our own code is tight, so it is measured before any look work.
- **CI:** it draws in software, so it checks pictures and behaviour. Speed is measured by hand on the M4, which says little about weaker laptops; the quality steps cover those.

### Checks

Each session: `npm run type-check`, `check:lint`, `format:check`, `test:unit -- --run`, `build-only`, `check:size`, `test:e2e`. Visual tests run in the CI image. Then walk event → map → seat → Compare → summary → ticket at 1440 with `?render=3d` and `?render=2d`, and at 390.

## 3. Motion

| Interaction                         | v1           | v2                                                                                  |
| ----------------------------------- | ------------ | ----------------------------------------------------------------------------------- |
| Section fly-in                      | 700 ms       | 850 ms, `power3.inOut`                                                              |
| Return to full venue                | 700 ms       | 650 ms, `power3.inOut`                                                              |
| Group selected (camera settle)      | 700 ms       | 450 ms, `power2.out`; not added after the fly-in                                    |
| Seat to seat, same / other section  | 480 / 700 ms | Keep v1: 480 ms and its curve match the spec, which has no value for other sections |
| Compare reveal / card               | none         | 550 / 350 ms, `power2.out`, starting together                                       |
| Seat selection                      | none         | 180 ms, `power2.out`                                                                |
| Confirmation ticket                 | 950 ms       | 700 ms, `power3.out`                                                                |
| Panel, suggestions, plan cone, chip | 340–1500 ms  | Keep v1: not in the spec                                                            |

## 4. Tests and baselines

- **Logic:** after §0, oracle and unit tests stay unchanged, except map hit tests that backlog 5 moves in U1 (ADR-19). One e2e edit for the renderer: the `glide()` helpers wait 850 ms, exactly the new fly-in, so they go to 1,000 ms.
- **ADRs:** 15 the cache fix; 16 adds WebGL, the layered canvases and the 3D budget (amends ADR-1); 17 sets the motion values (amends ADR-5); 18 retires pixel parity with the prototype (part of ADR-3); 19 records the approved interaction changes and the new overview camera (§6).
- **Visual regression:** the 13 cameras in 2D and 8 in 3D (5 without the 3D map), made in the CI image and approved before they are committed. Limits: 0.1% of pixels in 2D, 1% in 3D (still LED frame, no grain).
- **CI image:** the visual tests and the baseline job run in the same pinned Playwright container, with the version in `package-lock.json`.
- **Baseline updates:** `.github/workflows/baselines.yml`, started by hand (`workflow_dispatch`) on a branch, with a choice of `2d`, `3d` or both. It regenerates the baselines in that container and uploads them as an artifact. It has read access only and commits nothing. The artifact is downloaded, and its images are looked at and committed by hand. CI itself never updates a baseline. GitHub offers the button only once the file is on `main`, so it merges first (session 1a).
- **Contrast (spec §9):** a unit test on the palette, plus samples behind labels and controls. Two known problems: amber on Category 2 cyan is 1.06:1, so the selection keeps its size and numbers and gains a dark outline; sold seats on slate are 1.43:1, so the folded shape must carry the state.

## 5. Budgets

- **Speed:** 60 fps on desktop at 1440×900 during a fly-in, on a named test machine; no frames when idle.
- **Initial JS:** 74 KB gzip today. `check:size` enforces both initial-JS rules of [CLAUDE.md](../CLAUDE.md).
- **3D chunk:** at most 180 KB gzip; `check:size` fails above it (ADR-16). A test build of `three` and `postprocessing` alone is 159 KB. Session B1 measures the real size, with bloom and depth of field in the build. Pin `three` to 0.187; `postprocessing` does not support 0.188 yet.
- **Assets, both renderers:** crowd, band, hills, desk and stage textures, ≤ 380 KB together (now 340; v1 had 426).
- **Assets, 3D only:** none planned. The LED wall and the concrete are drawn by code.

## 6. Backlog

The numbers are those of [v2-backlog.md](v2-backlog.md). Item 8 is part of Stage A and ships in v1.1.0; the other nine ship in v1.2.0. Item 5 changes the overview camera, so U1 regenerates the mobile overview baseline, which needs approval. A new string also needs approval.

| #   | Item                                      | Session | Accepted when                                                                  |
| --- | ----------------------------------------- | ------- | ------------------------------------------------------------------------------ |
| 1   | Touch seat picking (390)                  | U1      | A mis-aimed tap does not place a group (proposal A)                            |
| 2   | Back leaves the venue                     | U1      | Back never skips from an open layer to the event page (proposal B)             |
| 3   | Seat view is a short, crowded strip (390) | U2      | The view is at least 40% of the screen height and no control covers the stage  |
| 4   | Compare stacks (390)                      | U2      | Two views are visible together (proposal C)                                    |
| 5   | Overview map is small (390)               | U1      | The venue fills at least 40% of the screen height; labels do not overlap       |
| 6   | No prices in an open section              | U1      | The section's price and restricted price stay on screen                        |
| 7   | Restricted warning is easy to miss        | U2      | "Kısıtlı görüş" on a card has the warning style of the rating chip             |
| 8   | Sold seats are barely visible             | 2       | Readable in greyscale and at least 3:1 against the terrace, by shape or colour |
| 9   | Timeline text half faded between hours    | U2      | Wherever the scroll stops, one step is fully readable (proposal D)             |
| 10  | Summary view is too small (390)           | U2      | The view is at least 240 px high and the plan inset leaves the stage clear     |

### Proposals for approval

These change how the flow behaves. All four are decided and shipped in v1.2.0; ADR-19 has the full decisions, and ADR-11 the timeline.

| Proposal | Item | Change                                                                                                         | Status                                                                                                        |
| -------- | ---- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| A        | 1    | On touch, a first tap previews the group and a second tap on it places it. Mouse and keyboard stay as they are | Decided, changed (ADR-19): one tap selects, and takes the nearest place that fits                             |
| B        | 2    | Each open layer enters the browser history, so Back closes one layer in the order of Esc                       | Decided, as proposed (ADR-19)                                                                                 |
| C        | 4    | On mobile, compare uses shorter previews, so two fit on one screen and the third is a scroll away              | Decided, changed (ADR-19): tabs with one card at a time                                                       |
| D        | 9    | Timeline text switches from one hour to the next at the midpoint instead of fading out and in                  | Decided, changed (ADR-19): it changes at the midpoint, but the old text fades out before the new one comes in |

Later, with no release set: breadcrumb segments as dropdown selectors (Overrides, 7), because they change a flow.

## 7. Sessions (one PR each, CI green)

| #   | Model  | Work                                              | Accepted when                                                                                                                                                     |
| --- | ------ | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Sonnet | View cache fix, ADR-15 (§0)                       | New test fails before and passes after; oracle sweep green. **Release v1.0.1**                                                                                    |
| 1a  | Sonnet | Baseline workflow, pinned CI container            | A dispatched run uploads an artifact and commits nothing                                                                                                          |
| 1   | Sonnet | ADR-18, ADR-17, palette, baselines, contrast test | Moving v1's colours changes 0 pixels; only then is parity retired                                                                                                 |
| 2   | Opus   | Map grade, seats, `post.ts`                       | Stage is brightest; states readable in greyscale (backlog 8); prices visible; contrast sampled behind the HTML controls (spec §9); ≤ 20% slower per frame than v1 |
| 3   | Opus   | Seat view grade, motion                           | Front, far, side and blocked views clearly differ. **The 2D baselines are approved; Stage A ships as v1.1.0**                                                     |
| U1  | Opus   | Backlog 1, 2, 5, 6; ADR-19                        | Proposals A and B decided before the start; §6 rows met; e2e at 390 for what was approved; new overview baseline approved                                         |
| U2  | Sonnet | Backlog 3, 4, 7, 9, 10                            | Proposals C and D decided before the start; §6 rows met; screenshots at 390 and 1440. **Release v1.2.0**                                                          |

Stage B had its own sessions, B1 to B6 (§2). It stopped after B1 and a look test.

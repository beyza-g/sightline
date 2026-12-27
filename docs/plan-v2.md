# Sightline v2 plan: the cinematic renderer

v2 changes how the venue is drawn, following [v2-visual-spec.md](v2-visual-spec.md) (its Overrides win). Logic, flows and copy stay as in v1.0.0, apart from the cache fix (§0) and the backlog items (§6). For the renderer, only `render/`, the wiring in `index.ts` and the camera timing in `MapView.ts` change in `src/engine`. Stage A ships on its own, then the backlog; Stage B follows behind a flag. The stack and architecture rules are in [CLAUDE.md](../CLAUDE.md) and are not repeated here.

## Releases

Sessions U1 and U2 and the v1.2.0 row are replaced by [plan-v1.2.md](plan-v1.2.md).

| Release | Contents                          | Tagged after |
| ------- | --------------------------------- | ------------ |
| v1.0.1  | View cache fix (§0)               | session 0    |
| v1.1.0  | Stage A (§1)                      | session 3    |
| v1.2.0  | Backlog sessions U1 and U2 (§6)   | session U2   |
| v2.0.0  | Stage B, WebGL behind `auto` (§2) | session 8    |

Stage B merges into `main` with the flag on `2d`, so `main` can be released at any time.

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

## 2. Stage B: WebGL with three.js

**Adapter.** It lives in `src/renderer3d/`, under the rules in [CLAUDE.md](../CLAUDE.md). `MapView` and `SeatView` already draw through two functions, `drawMap` and `renderView`; the adapter swaps those.

**Canvases.** Layered by default: WebGL behind, and the v1 canvas in front, transparent, for labels, capsule, tooltip, hit areas and "Çizim". Input stays on the 2D canvas. The adapter adds and removes the WebGL canvas, and the night background of the 2D canvas is off while it is there. Both v1 cameras are pinhole cameras, so WebGL can match them exactly.

- The map and the seat panel view each have a layered WebGL canvas.
- Suggestion and compare thumbnails are stills: one shared offscreen context draws each once and copies it into its canvas. That keeps at most three WebGL contexts.
- The other approach, one context that copies every frame into the v1 canvases, is measured in session 4 and recorded in ADR-16. It is not the default.

**Scene** (from `venue-geometry.json`)

- Terraces, stairs, aisles, stage, roof, towers, LED wall, side screens and sound desk. Obstructions use the same boxes as `lineOfSight`, so picture and rating agree.
- One seat model (≤ 150 triangles), 2,012 instances. The crowd is instanced from v1's head sprites.
- The LED video plays for 5 s after the camera settles, then holds. It needs no pause button (WCAG 2.2.2), and the page goes idle.
- ACES, bloom, vignette and grain as in spec §5; DoF at half resolution, only during camera moves.

| Too costly in real time       | Substitute                                                  |
| ----------------------------- | ----------------------------------------------------------- |
| Ambient occlusion             | Darkening baked into the terraces; soft shadow under seats  |
| Volumetric beams and haze     | Additive cones with noise; distance fog                     |
| Nine lights with shadows      | Four lights without shadow maps; other sources are emissive |
| LED wall as an area light     | One point light in the video's average colour               |
| Photoreal people and surfaces | Photo sprites, one concrete texture; stylised, not a photo  |

**Fallback.** `VITE_RENDERER` stays `2d` until session 8; `?render=2d|3d` overrides it. `auto` picks 3D only above 760 px with a fine pointer, hardware WebGL2, no reduced motion and no data saver. 2D draws first, and 3D replaces it between camera moves. `?render=3d` also accepts software WebGL, so CI can draw it. Slow frames drop DoF, then resolution, then bloom, then return to 2D. A lost context also returns to 2D. 3D loads on `/mekan` only.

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
- **Visual regression:** the 13 parity cameras in 2D and 8 in 3D, made in the CI image and approved before they are committed. Limits: 0.1% of pixels in 2D, 1% in 3D (still LED frame, no grain).
- **CI image:** the visual tests and the baseline job run in the same pinned Playwright container, with the version in `package-lock.json`.
- **Baseline updates:** `.github/workflows/baselines.yml`, started by hand (`workflow_dispatch`) on a branch, with a choice of `2d`, `3d` or both. It regenerates the baselines in that container and uploads them as an artifact. It has read access only and commits nothing. The artifact is downloaded, and its images are looked at and committed by hand. CI itself never updates a baseline. GitHub offers the button only once the file is on `main`, so it merges first (session 1a).
- **Contrast (spec §9):** a unit test on the palette, plus samples behind labels and controls. Two known problems: amber on Category 2 cyan is 1.06:1, so the selection keeps its size and numbers and gains a dark outline; sold seats on slate are 1.43:1, so the folded shape must carry the state.

## 5. Budgets

- **Speed:** 60 fps on desktop at 1440×900 during a fly-in, on a named test machine; no frames when idle.
- **Initial JS:** 74 KB gzip today. `check:size` enforces both initial-JS rules of [CLAUDE.md](../CLAUDE.md).
- **3D chunk:** target ≤ 180 KB gzip, hard limit 220 KB (ADR-16). `check:size` warns above the target and fails above the limit. A test build of `three` and `postprocessing` alone is 159 KB, which leaves about 21 KB to the target and 61 KB to the limit for the adapter and the scene. Session 4 measures the real size and reports it in ADR-16. Pin `three` to 0.187; `postprocessing` does not support 0.188 yet.
- **Assets, both renderers:** crowd, band, hills, desk and stage textures, ≤ 380 KB together (now 340; v1 had 426).
- **Assets, 3D only:** concrete texture ≤ 80 KB; self-made LED loop (5 s, 960×370, VP9) ≤ 900 KB.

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

These change how the flow behaves. None is decided: each one is approved, changed or rejected before its session starts, and an item without approval is left out of that session. ADR-19 records the outcome.

| Proposal | Item | Change                                                                                                         | Status |
| -------- | ---- | -------------------------------------------------------------------------------------------------------------- | ------ |
| A        | 1    | On touch, a first tap previews the group and a second tap on it places it. Mouse and keyboard stay as they are | Open   |
| B        | 2    | Each open layer enters the browser history, so Back closes one layer in the order of Esc                       | Open   |
| C        | 4    | On mobile, compare uses shorter previews, so two fit on one screen and the third is a scroll away              | Open   |
| D        | 9    | Timeline text switches from one hour to the next at the midpoint instead of fading out and in                  | Open   |

After v2.0.0: breadcrumb segments as dropdown selectors (Overrides, 7), because they change a flow.

## 7. Sessions (one PR each, CI green)

| #   | Model  | Work                                                | Accepted when                                                                                                                                                     |
| --- | ------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Sonnet | View cache fix, ADR-15 (§0)                         | New test fails before and passes after; oracle sweep green. **Release v1.0.1**                                                                                    |
| 1a  | Sonnet | Baseline workflow, pinned CI container              | A dispatched run uploads an artifact and commits nothing                                                                                                          |
| 1   | Sonnet | ADR-18, ADR-17, palette, baselines, contrast test   | Moving v1's colours changes 0 pixels; only then is parity retired                                                                                                 |
| 2   | Opus   | Map grade, seats, `post.ts`                         | Stage is brightest; states readable in greyscale (backlog 8); prices visible; contrast sampled behind the HTML controls (spec §9); ≤ 20% slower per frame than v1 |
| 3   | Opus   | Seat view grade, motion                             | Front, far, side and blocked views clearly differ. **The 2D baselines are approved; Stage A ships as v1.1.0**                                                     |
| U1  | Opus   | Backlog 1, 2, 5, 6; ADR-19                          | Proposals A and B decided before the start; §6 rows met; e2e at 390 for what was approved; new overview baseline approved                                         |
| U2  | Sonnet | Backlog 3, 4, 7, 9, 10                              | Proposals C and D decided before the start; §6 rows met; screenshots at 390 and 1440. **Release v1.2.0**                                                          |
| 4   | Opus   | ADR-16, adapter, layered canvases, flag, test scene | WebGL matches `projection()` within 0.5 px; copy approach and 3D chunk size measured and in ADR-16; every fallback tested                                         |
| 5   | Sonnet | Full venue, seat instances, states                  | 2,012 seats at their JSON positions; map e2e passes in 3D; ≤ 100 draw calls                                                                                       |
| 6   | Opus   | Lights, post-processing, quality steps              | Bloom only on stage and LED; 60 fps; forced slow frames end in 2D                                                                                                 |
| 7   | Opus   | 3D seat view, crowd, LED video                      | Blocked seats show the blocker the chip names; thumbnails share one context                                                                                       |
| 8   | Sonnet | Hardening, 3D baselines, README, `auto`             | e2e and axe pass in both; Lighthouse ≥ 90; budgets met. **The 3D baselines are approved first; release v2.0.0**                                                   |

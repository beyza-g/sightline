# Architecture decisions

Short ADRs for the Sightline build. Status is "Accepted" unless noted. Referenced from [plan.md](plan.md) and from code comments as `ADR-n`.

## ADR-1: Canvas 2D over SVG for the map, preview and inset

**Context.** The map draws 2,012 seats, trees, the pit crowd and labels through a tilted camera. The preview draws about 1,000 head sprites and perspective-textured quads. Both redraw on every frame of a camera move.
**Decision.** Port the prototype's Canvas 2D drawing as it is. SVG only for DOM icons.
**Consequences.** Fast redraws and visual parity with the prototype. Hit testing is manual (`sectionAt`, `seatAt`, `pitPointAt`), and accessibility comes from DOM controls next to the canvas, not from the drawing.

## ADR-2: The engine lives outside Pinia (`markRaw`)

**Context.** The engine graph is cyclic (seat → row → section → seats), and it relies on object identity (`g !== mostAlike`, `group.section !== section`). Vue's reactive proxies would break those checks and slow every lookup.
**Decision.** `useEngine()` returns a `markRaw` singleton. Groups go into stores as `markRaw`/`shallowRef`. Stores keep plain UI state and references to engine objects.
**Consequences.** A unit test asserts that `isReactive(selection)` is false. Components re-render on reference changes, never on changes deep inside the engine.

## ADR-3: The prototype engine is the test oracle

**Context.** The handoff says `design/engine.js` matches the running prototype exactly. It imports in Node with no shim (checked): browser APIs are used only inside the drawing code.
**Decision.** Tests import `design/engine.js` and compare the TS port with it. Logic must match **exactly**: an every-seat × N 1–8 sweep and the spec §8 tables. Drawings must match **within tolerance**: 12 key cameras, pixelmatch threshold 0.1, ≤ 0.05% differing pixels.
**Change (2026-12-25, session 3b).** The limit was 0.5%. Every camera, the map included, differs by 0.000%, because the port makes the same canvas calls in the same browser. At 0.5%, a 1440×900 map could differ by 6,480 pixels, enough to hide a missing label or tooltip; at 0.05% it is 648. The pixelmatch threshold stays at 0.1: it sets how different one pixel's colour may be, not how many pixels may differ.
**Change (v2, session 1).** Drawings are no longer compared with the prototype (ADR-18). The logic comparison stays.
**Consequences.** `design/engine.js` is read-only. A deliberate change in behaviour updates the oracle expectation in the same PR and is listed as an intended difference (the first is the restricted-price label line; ADR-13 changes prices).

## ADR-4: Breakpoints follow container width

**Context.** The spec defines its type and breakpoints in `cqw` and container widths (≤ 1180, ≤ 760), not window widths.
**Decision.** CSS container queries on the app container. `useUiStore` mirrors them with a ResizeObserver for logic that needs them (e.g. "tıkla" vs "dokun", label sizes). Some screens have a limit of their own: the suggestions are beside the map from 880 px (ADR-19).
**Consequences.** Layout works when embedded or resized. Tests set the container size, not only the viewport.

## ADR-5: GSAP animates the DOM only

**Context.** GSAP is a dependency, and the engine has its own rAF camera tweens (700 ms and 480 ms, ease-in-out cubic, log-scale zoom), which are part of visual parity.
**Decision.** GSAP and ScrollTrigger handle DOM motion: the panel, sheet, sticky bar, ticket landing and the scroll story (which feeds `journeyCamera`). Canvas cameras keep the engine's tweens. `gsap.matchMedia` handles reduced motion.
**Consequences.** One easing source per surface. Reduced motion is handled in two places: the engine's `prefersReducedMotion` and `gsap.matchMedia`.

## ADR-6: Carried-over quirks are tracked tech debt

**Context.** Exact logic parity requires keeping the prototype's oddities.
**Decision.** Keep them as they are, and mark each in code with `// TECH-DEBT(ADR-6): …`. Known items:

- `DEG = 57.3`, a rounded degrees-per-radian value; the map's `arcPoints` uses 57.2958.
- The arc loops end at `0, 7` instead of `2π`.
- One seeded random stream shared by the pit crowd, the seat crowd and the trees, so the order of creation is fixed.
- `#0066FF` in the geometry for Ayakta is unused; the code uses `#0A4BE0`.

**Paid off (2026-12-25, session 5).** On the overview, wheel and pinch opened a sold-out section, while a click only reported it. Now click, wheel, pinch and the keyboard list all enter it and show the same toast, which suggests the section opposite (B → D: same price and distance). When the group does not fit there, it suggests the section of the nearest place. No seat of a sold-out section can be chosen. `MapView` has no `soldOut` handler any more; the oracle test maps the oracle's `soldOut` to entering the section.

**Paid off (2026-12-26, session 8).** Angle-only "Kısıtlı" seats were sold at full price (spec §9, gap 1); see ADR-13.

**Paid off (2026-12-26, session 8).** Toggling "Çizim" during a camera move cancelled it, and left the preview between two seats. The move now goes on. Drawings are unchanged.

**Consequences.** `grep TECH-DEBT` lists the debt. Paying an item off changes the oracle expectation (ADR-3) and needs its own PR.

## ADR-7: Map input differs from the prototype where it got stuck

**Context.** The map's drawing, camera targets and hit tests match the prototype exactly. Its input handling was written for a mouse. On a trackpad, the wheel events that follow a swipe stopped the glide into a section halfway. So did any redraw during a glide, such as the pointer leaving the canvas. There was no pinch.
**Decision.** `MapView` keeps the spec's rules (5 px drag start, 74 px per metre, wheel in opens, wheel out returns) and changes these:

- A redraw never stops a glide. A resize during a glide jumps to the new target.
- The wheel is ignored during a glide, and until a 200 ms pause after a gesture that opened or closed a section.
- Two fingers pinch: around the fingers inside a section, and to open or close one. A trackpad pinch (wheel with Ctrl) zooms faster than a scroll.
- A drag captures the pointer, so it continues over the panel. Only the main mouse button counts. A swipe on the overview is not a click.

**Consequences.** Unit tests in `mapView.spec.ts` cover these rules, because the oracle cannot. Safari on a Mac reports a trackpad pinch through its own `gesturestart` and `gesturechange` events. The map handles them with the same rules, and ignores them while a finger is down, because iOS sends them along with its pointer events.

## ADR-8: Archivo is self-hosted

**Context.** The prototype loads Archivo from Google Fonts. The map draws its labels on a canvas, so the font is also part of visual parity.
**Decision.** Ship the files of `@fontsource-variable/archivo` with the app; no request goes to Google. `src/styles/fonts.css` declares them as `Archivo`, the name the engine asks for, with the weight and width axes (display text uses `font-stretch: 125%`). Subsets: latin, latin-ext (Turkish letters, ₺) and the two arrows ← → from the extra file. The parity harness and the dev pages use the same file.
**Consequences.** No third-party request, and the same font in tests and production. A character outside these ranges falls back to Helvetica or Arial; a new one needs its range added. The six characters the app uses from latin-ext (Ğ ğ İ Ş ş ₺) are a file of their own, `src/assets/fonts/archivo-turkish-wdth.woff2`, made with `pyftsubset --unicodes=U+11E-11F,U+130,U+15E-15F,U+20BA --layout-features='*'`; the full file loads only for other letters.

## ADR-9: Performance budget of 250 KB initial JavaScript

**Context.** The engine and the venue geometry (440 KB of JSON before compression) must not slow down the event page.
**Decision.** CI fails when the initial JavaScript is over 250,000 bytes gzipped. `scripts/check-bundle-size.mjs` counts what a first visit to `/` downloads: the entry, the event route and their static imports, from Vite's manifest. It is a script, not `size-limit`, because it needs no dependency and follows the chunk graph instead of file name patterns. Routes are lazy, and the router imports the flow store (and with it the engine) only when a route needs it. When a file does not load, as in a page from before a new version, `missingCode.ts` tries it a second time and then loads the page again, because Safari keeps a failed import until then; the choice is kept for the tab. It does so once for each screen or part of a screen. After that, and offline, a message offers "Tekrar dene". A lazy import goes through `loadCode` or `loadPart`. The host answers 404 for a missing file under `/assets/`, not `index.html`. The code of the summary loads in the background once a place is selected. Lighthouse CI also asks for performance ≥ 0.9 at 1440 and 390 wide.
**Consequences.** A static import of the engine from the shell shows up as a jump in the number. If the landing route moves to another file, the script fails until its list is updated.

## ADR-10: Restricted prices on the labels, and keyboard access to the canvas

**Context.** The prototype's labels hide the cheaper restricted seats, and a first seat cannot be chosen by keyboard (spec §9, gaps 2 and 3). The map is a canvas, so nothing on it can take the focus.
**Decision.**

- Sections with restricted seats on sale (A, C, D, E, F, K, L, R) get the line "Kısıtlı 1.150 ₺'den". On mobile the labels nearly touch, so the line breaks in two and drops the ₺: "Kısıtlı / 1.150'den". The keyboard list always has the full text.
- `SectionList` is a list of buttons, visible while it has keyboard focus. `SeatGrid` is an ARIA grid with one invisible cell per seat of the open section; the focused cell lies on its seat, so the browser's own focus ring shows it. `MapView.previewSeat` draws the hover preview for it and pans when the seat is out of view.
- In the grid the arrow keys move between seats. Anywhere else on the page they move the selected group. Enter in the standing area places the group 5 m from the stage; the arrow keys move it from there.

**Consequences.** The overview differs from the oracle on purpose. The parity test blanks those eight label boxes and compares the rest as before. `mapView.spec.ts` checks the label texts.

## ADR-11: The event page scrolls natively, and loads the engine late

**Context.** The scroll story and the preview scene follow the scroll position. They must not stutter on touch, and the event page must stay fast (ADR-9).
**Decision.**

- The stages stick with CSS (`position: sticky`). ScrollTrigger only reports the progress; it pins nothing. On phones the stages are as tall as the screen without the browser bars (`lvh`) and their text stays inside the smaller height (`svh`), so nothing resizes when the bars move.
- The scroll chooses the hour of the timeline; it does not drive the fade (v1.2, backlog 9). At the midpoint between two hours the old text fades out in 140 ms, and only then the new one comes in. The photo, line and dots change with it. A scroll can stop anywhere without leaving two hours half faded. The captions of the preview change in the same way; its camera still follows the scroll.
- The scenes are shorter in v1.2: one screen plus 3 × 480 px for the timeline and 2 × 480 px for the preview, on a phone 3 × 260 and 2 × 280 px. The page is about 5.6 screens long at 390×844.
- The engine loads when the preview scene is one screen away. Off screen, the scene draws nothing.
- With reduced motion there are no sticky scenes: four plain steps and three still previews. Spec §2 let the story follow the scroll in that case.
- The HTML preloads the hero photo and the code of the event page, on `/` only (`scripts/preload-event-page.ts`). The timeline photos wait for the hero photo, and ScrollTrigger loads after the first render.
- The photos are WebP versions of `design/assets`. Phones get portrait crops, cut at each photo's `object-position`. The 20.00 photo is the exception, and differs from the spec (`design/assets.md`: `50% 78%`, mobile `50% 50%`): a centred crop cuts the support act off the stage, so its phone crop is 778×1145 from x = 720 of the 1800 px original, around the guitarist. Screens of 760 px and less held sideways get the full photo, as before.
- The event page and the other screens cross-fade with the View Transitions API. Without it, or with reduced motion, the next screen appears at once.

**Consequences.** The "from" prices are written in `copy.ts`; a unit test compares them with the geometry. A changed photo needs its WebP files made again.

## ADR-12: The site is not indexed

**Status.** Replaced by ADR-23.

**Context.** Sightline is an unofficial concept that uses another company's brand name, with a fictional event and demo prices. A search result could pass for a real ticket page.
**Decision.** `public/robots.txt` disallows everything, and `index.html` carries `<meta name="robots" content="noindex, nofollow">`. The meta description stays, for the preview of a shared link.
**Consequences.** `indexing.spec.ts` checks both. A crawler that obeys `robots.txt` never reads the `noindex`, so an address linked from elsewhere can still be listed, without a text from the page. An `X-Robots-Tag` header would not change that; only letting crawlers in to read the `noindex` would.

## ADR-13: Every "Kısıtlı" seat has the restricted price

**Context.** The prototype lowers the price of a seat only when part of the stage is hidden. Seats rated "Kısıtlı görüş" for their angle alone (over 78°, in Sol Yan and Sağ Yan) cost the full price (spec §9, gap 1).
**Decision.** Every seat rated "Kısıtlı" costs the section's `restrictedPrice` (80%) and is a restricted seat. `createVenue` applies this with the same rule as the rating. `design/venue-geometry.json` and `design/engine.js` are unchanged.
**Intended difference from the prototype.** 132 seats in Sol Yan and Sağ Yan change, 91 of them on sale: 1.450 ₺ becomes 1.150 ₺.

- Counts: 901 available and 187 restricted become 810 and 278. Accessible (12) and sold (912) are unchanged.
- The map draws them as restricted seats, and the seat grid calls them "Kısıtlı görüş".
- Group totals, the summary split and the compare differences follow: `L4-6` for two is 2.300 ₺, not 2.900 ₺.
- "En uygun fiyat" moves from F Blok, row 11, to row 1 of a side section for 1–3 people (the same total, a better score). For 8 it is 9.200 ₺ in Sağ Yan, not 10.100 ₺ in Sol Yan. Other suggestions and compare columns can differ too.
- The view cache quirk (ADR-6: the key ignores `visibleShare`) can now reach that suggestion. After the suggestions for 1 person, the pick for 3 is Sol Yan seats 10–12 instead of 9–11, and its view reads as unblocked although seat 12's is not. The price and the rating are right. Fixing the cache is its own change.
- The "Kısıtlı … 'den" lines are on the same sections with the same prices, because Sol Yan and Sağ Yan already had restricted seats.

**Consequences.** The oracle gets the same difference in its data: `repriced.ts` reprices the seats that `design/engine.js` itself rates "Kısıtlı", so the unit and drawing parity stay exact for everything else. A group is rated from its middle, so a group rated "İyi" can hold a seat at the restricted price.

## ADR-14: No image credits; modified photos used in a non-commercial demo with a removal note

**Context.** The images are made from photos whose photographers and sources are not recorded. Sightline is a non-commercial portfolio demo.
**Decision.** No per-image credits or table of rights. The README says that the photos are modified, that rights stay with their owners, and that an owner can open an issue to have one removed. `design/assets.md` keeps which photo each file comes from and how it was edited.
**Consequences.** The note gives no permission to use the photos; an owner can still object. A removal means replacing every file made from that photo, listed in `design/assets.md`.
**Change (ADR-23).** The site is no longer noindex, so search engines can find the photos too.

## ADR-15: The view cache key holds every input

**Context.** The prototype caches a view by `x`, `y` and `eye`, rounded to 2 decimals (ADR-6, ADR-13). `visibleShare` was left out, so groups of different sizes at one point shared a view, and standing points less than 1 cm apart could too. A chip or rating could then disagree with the picture or the seat, depending on what had been asked for first.
**Decision.** The key is `x`, `y`, `eye` and `visibleShare`, unrounded. This replaces the quirk in ADR-13. `design/engine.js` is unchanged.
**Intended difference from the prototype.** Every view equals the prototype's view with a cold cache. The oracle tests get this by giving the prototype the same complete key (`oracle.ts`). After the suggestions for 1 person, the pick for 3 is no longer changed by the cache.
**Consequences.** `viewCache.spec.ts` covers this. The standing area and the scroll story add one entry per distinct point, so the cache is an LRU of 4,000 views.

## ADR-16: No 3D renderer; the venue stays in Canvas 2D

**Status.** Decided: no-go. Stage B of [plan-v2.md](plan-v2.md) is stopped after session B1 and a look test. ADR-1 stands unchanged.
**Context.** Stage B would have drawn the seat view, and perhaps the map, in WebGL. Session B1 measured a plain scene against fixed limits. The look test then gave the seats D7 and L4 the look of the 2D picture in 3D: the same cut-outs, LED wall, beams and haze, with trusses around the boxes of `lineOfSight`.
**Decision.** The seat view and the map stay in Canvas 2D. No renderer code and no `three` or `postprocessing` go into `main`. Sessions B2 to B6 are dropped.
**Reasons.**

- **Too little gain.** In motion the 3D seat view looks almost the same as the 2D one, and Stage B asked for a clearly better picture.
- **Too much cost.** It would add a chunk of 155.9 KB gzip, about twice the initial JavaScript, and several more sessions. A second renderer would also have to be tested and kept equal to the first, because 2D stays as the fallback.
- **The map had already failed.** With the map in 3D as well, memory was almost three times the limit, and the roof hid the LED wall from the overview camera.

**Measured** on an Apple M4 at 1440×900 and device pixel ratio 2. Frame times are 95th percentiles, and bold values are over the limit.

Session B1, plain scene without effects, drawn at pixel ratio 2:

| Measure                                   | Limit    | Panel in 3D, map in 2D | Map and panel in 3D |
| ----------------------------------------- | -------- | ---------------------- | ------------------- |
| CPU per frame                             | ≤ 8 ms   | 1.8 to 1.9 ms          | 2.7 to 2.9 ms       |
| GPU timers per frame                      | ≤ 8 ms   | 3.3 to 3.4 ms          | **9.1 to 11.1 ms**  |
| 3D chunk with bloom and depth of field    | ≤ 180 KB | 149.9 KB               | the same chunk      |
| Added memory, scene alone                 | ≤ 150 MB | 128 to 138 MB          | **414 to 418 MB**   |
| Added memory after 10 more open and close | none     | 1 MB                   | not measured        |
| Projection error                          | ≤ 0.5 px | 0.23 px                | < 0.01 px           |

Look test, panel only, with bloom:

| Measure                                   | Limit    | Pixel ratio 1.6 | Pixel ratio 2 |
| ----------------------------------------- | -------- | --------------- | ------------- |
| CPU per frame, venue page                 | ≤ 8 ms   | 2.9 ms          | not measured  |
| GPU timers per frame, venue page          | ≤ 8 ms   | **10.5 ms**     | not measured  |
| GPU timers per frame, scene alone         | ≤ 8 ms   | 6.2 ms          | not measured  |
| 3D chunk with bloom and depth of field    | ≤ 180 KB | 155.9 KB        | the same      |
| Added memory, scene alone                 | ≤ 150 MB | 139 MB          | **182 MB**    |
| Added memory after 10 more open and close | none     | 5 MB            | not measured  |

- **Speed was not the reason.** The GPU timers count overlapping work twice. Drawn without a pause, a frame of the look test took about 3 ms, and none of 680 display frames took more than 20 ms. Slower computers were not tested.
- **An error in B1.** Frames of 50 to 67 ms in the first measurement came from the script, which counted the rest between two moves as a frame.

**Consequences.** The code stays on the branches `feat/3d-spike` (PR #40, closed without merging) and `feat/3d-look`, for reference only. The open backlog items for v2.0.0 move to v1.4.0. A new attempt needs a clear visual gain over 2D first, and a new ADR.

## ADR-17: v2 motion values

**Context.** The v2 visual spec (§8) gives durations and easings that differ from v1's. Amends ADR-5.
**Decision.**

| Interaction                         | v1           | v2                                               |
| ----------------------------------- | ------------ | ------------------------------------------------ |
| Section fly-in                      | 700 ms       | 850 ms, `power3.inOut`                           |
| Return to full venue                | 700 ms       | 650 ms, `power3.inOut`                           |
| Group selected (camera settle)      | 700 ms       | 450 ms, `power2.out`; not added after the fly-in |
| Seat to seat, same / other section  | 480 / 700 ms | Unchanged                                        |
| First seat of a page load (ADR-22)  | none         | 1,150 ms, `easeInOutCubic`                       |
| Compare reveal / card               | none         | 550 / 350 ms, `power2.out`, starting together    |
| Seat selection                      | none         | 180 ms, `power2.out`                             |
| Confirmation ticket                 | 950 ms       | 700 ms, `power3.out`                             |
| Zoom buttons (v1.2)                 | none         | 320 ms, `power2.out`                             |
| Seat sheet on a phone (v1.2)        | 380 ms       | 300 ms, `cubic-bezier(.2, .8, .2, 1)`            |
| Swipe on the view, release (v1.2)   | none         | 240 ms, `power2.out`                             |
| Event page, text out / in (v1.2)    | with scroll  | 140 / 260 ms, `ease`, one after the other        |
| Event page, photo and line (v1.2)   | with scroll  | 400 ms                                           |
| Panel, suggestions, plan cone, chip | 340–1500 ms  | Unchanged: not in the spec                       |

The canvas cameras keep the engine's own tweens (ADR-5), with these curves and times. Every new motion has a reduced-motion path.
**Consequences.** Applied in session 3. A seat view that gets a new place during a move goes on with `power2.out`, so quick steps do not stop and start. The e2e `glide()` helpers wait 1,000 ms. The panel that opens for a chosen group changes the map's insets; during a fly-in that belongs to the fly-in.

## ADR-18: Pixel parity with the prototype is retired

**Context.** Stage A of [plan-v2.md](plan-v2.md) redraws the venue, so a comparison with the prototype's drawing (ADR-3) would fail on purpose. Before it was retired, the colours moved into `render/palette.ts`, and 41 renders of the port were byte-identical before and after. The old check was looser than its report: it printed 0.000% for `map-section-D-selection` and `map-section-P-standing`, whose raw pixels differed from the prototype's in 186 and 642 places, because pixelmatch counted none of them (threshold 0.1, anti-aliasing left out).
**Decision.** The 13 cameras are now visual regression tests of the app's own drawing: at most 0.1% of pixels may differ from a committed baseline, at pixelmatch threshold 0.05. 3D, from session B6, allows 1%. Baselines are made only by `.github/workflows/baselines.yml`, in the Playwright container that CI uses, with the version in `package-lock.json`. They are looked at and committed by hand. CI never writes one.
**Why 0.05.** The old threshold of 0.1 is lenient on a night scene: with every map terrace 16 levels lighter, it counted no pixel as different on either overview. At 0.05 the same lift is 6.8% of the desktop overview and 1.7% of the mobile one. `visual.spec.ts` draws both and checks that the lift is over the limits.
**Consequences.** Logic parity with `design/engine.js` is unchanged. The label mask of ADR-10 is gone. On another system, text and images render differently, so `npm run test:visual` can fail there on an unchanged drawing. A drawing change needs new baselines in the same PR.

## ADR-19: v1.2 interaction changes

**Context.** v1.2 changes how the flow behaves in places where the prototype and v1 did something else. This ADR collects those changes; [plan-v1.2.md](plan-v1.2.md) says which session adds what.
**Decision: Back closes one layer.** (session 2, backlog 2) Browser and Android Back used to leave the venue from an open section.

- The layers are, from the bottom: the section with its seat, the suggestions, Compare. `layers` in `flow.ts` is the only place with this order, for Esc and for Back.
- Each open layer has its own history entry, with the same address `/mekan`. The entry's state lists the layers open there. `useLayerHistory` writes it through the router (`push` with `state` and `force`).
- The store leads: a button or Esc closes the layer at once, and the history then goes back by as many entries. On Back, Forward and a reload the entry leads, and the store follows.
- A layer that is replaced (another section, or a suggestion instead of the sheet) goes back first and then adds the new entry, so Forward never opens something from an abandoned path.
- (Changed below, "the selection on the overview".) Intended difference: the ✕ of the seat panel (desktop only since session 6) removes the seat and leaves the section open, while Back, Esc and ← close a layer, here the section with its seat. The seat alone is no layer.
- On a phone the ← of the header closes the open section too. On the overview, and on desktop at any time, it leads to the event page.

**Decision: selectors on a phone.** (session 3) The top bar has ←, "Blok ▾ · Sıra ▾ · Koltuk ▾" and "2 kişi ▾" instead of the breadcrumb and the stepper. Desktop got the same selectors in session 10, with its stepper.

- `options.ts` answers what can be chosen. It uses `groupAt`, and shares the row matching with `stepRow`, so Sıra ▾ and ↑ ↓ land on the same place.
- Sıra and Koltuk only show for a selected seat, so choosing a block has to select one: the place nearest to the middle of the block. A seat that is already in the block stays. When the group does not fit in the block, it opens empty and the toast offers the nearest place elsewhere.
- In the standing area Blok ▾ only opens it: the tapped point is the place.
- Wheelchair seats are in the lists by name. A new row avoids them unless the group has one already or the row has no other room.
- (Changed below, "the selection on the overview".) On a phone the seat panel only shows for a seat in the open section. Opening another section used to leave the old seat's panel over the new section's map.
- Each list is a button with an ARIA listbox (`SelectMenu.vue`). Esc closes it before any layer. After a choice the focus goes back to its button and not to the panel, because the next selector is the next step.

**Decision: the map on a phone.** (session 4, backlog 5 and 6)

- The overview is 15% wider than the screen, so the outer edges of F and K run off it. From the stage roof to the last row it takes 33.2% of the screen height at 390×844 (28.8% before) and 40.5% at 320×568 (35.1% before). This was chosen over the whole venue (28.8%) and a crop of 38% (40.1%), which reaches backlog 5's 40% but leaves only a sliver of F and K.
- The angle stays: the width is the limit, so a lower camera makes the venue shorter and not taller.
- The labels never leave the screen and never cover each other. `NARROW_SHIFT` moves some of them along their block, and below 360 px they are smaller. A restricted price is "◐ 1.150".
- The labels are gone when the standing area is open. It is only 1.8 times the overview on a phone, so they fade out sooner there.
- The legends are one line. "Bana öner" is the only action on the overview, with the hint under it. "Tüm mekân" only shows in an open section and moves the focus to "Blok ▾", as ← does.
- An open section shows its price per person and its restricted price, or "Tükendi", until the seat panel shows the price of the selected place.
- The hint of the standing area is under it, above the price line. The other toasts stay at the top.
- The hit test of the mobile overview no longer compares with the oracle, whose camera is different. It has tests of its own.

**Decision: zoom buttons and touch picking.** (session 5, backlog 1)

- A phone has + and −. The steps are 1, 2, 4 and 7 times the overview, at most 74 px per metre. They count from the overview without the seat panel, so opening the panel does not move them. A step less than 15% away is skipped.
- − at the lowest step returns to the overview. In a section that closes its layer, as Back does.
- Above 1× without an open section, the overview can be dragged and pinched, and the prices stay on it. The labels then sit on their blocks and may leave the screen. A tap on a block opens it. At 1× a drag still does nothing, and a pinch opens a section.
- A touch tap in the open section always selects. When the seat is sold, the group does not fit, or the finger is between two rows, it takes `nearestGroup` in that section. When the section has no room for the group or is sold out, the toast answers. Mouse and keyboard still get the offer "Oraya yerleştir".
- A wheelchair place is chosen only by a tap on that seat, never as the nearest place.
- On a screen up to 700 px high the two buttons are side by side on the overview, because a column covers the price of J. With a seat selected they are beside "Tüm mekân" and "Bana öner".

**Decision: the seat sheet on a phone.** (session 6, backlog 3)

- The seat panel of a phone is a sheet with three heights: small 166 px, half 416 px but at most 62% of the screen, full the screen less 96 px. It does not lock the map. Desktop keeps its panel.
- Small has the place, its category, rating and price; half adds the view. Only the full sheet has the chips, "Detaylar", "Çizim", the split of the price and the way to Compare. Parts under the edge are `inert`.
- The first selection opens half. Later ones and a reload keep the last height; "Baştan başla" resets it.
- The 90 px price row is outside the part that moves, so it cannot shift.
- The handle is a button over the head of the sheet. A drag settles at the nearest height, or after a flick faster than 0.5 px/ms at the next one. A tap goes small, half, full, half. ↑ ↓ on it go one height, because a tap alone never reaches small.
- The sheet always has its full height and moves with a `transform`, as do the actions and zoom buttons above it. While it is dragged the LED wall waits, or the drag falls to 43 frames per second on a CPU slowed 4 times.
- The map camera follows small and half. The full sheet covers the map, so it leaves the camera alone, and the map and its actions are `inert`.
- (Changed below, "the selection on the overview".) There is no ✕ and no plan inset on a phone: ← closes the section with its seat, and the map shows the place. Closing only the seat is left to desktop.

**Decision: swipe to the next seat on a phone.** (session 7, backlog 3)

- A swipe on the seat view goes to the free place on that side, the one that ← → and the desktop buttons reach. The picture follows the finger, so a swipe to the left goes to the right.
- The camera moves between the two places, so every frame is a true view and not two pictures side by side. A finger that comes during a settle takes the camera where it is.
- It commits at 22% of the width or at 0.45 px/ms. A flick back to the start does not commit. One swipe is one step, however long it is; in the standing area it is 1.4 m.
- At the end of a row the camera leans 22% of the way to where the next seat would be, and returns.
- Only ↑ ↓ stay on the view, as 34 px squares with a 44 px touch area. Without a gesture, Koltuk ▾ and the arrow keys go to the side; in the standing area a tap on the map does too.
- Up and down on the view scroll the sheet, and a pinch zooms the page (`touch-action: pan-y pinch-zoom`, on the view only).
- With reduced motion the view stays still under the finger and jumps to the new place on release.
- The hint under the view names seats, so the standing area does not show it. The handoff's dots are left out: only ↑ ↓ are on the view.
- The steps of the standing area no longer say "1,4 metre" to a screen reader, on desktop too: metres belong under "Detaylar".

**Decision: the size question and suggestions on a phone.** (session 8, backlog 7)

- "Kaç kişisiniz?" is a sheet at the bottom.
- (Changed below, "three phone screens".) The suggestions are a carousel with CSS scroll snap, under "Sana N öneri". The map above shows the whole venue with a number on each place; the card in view is amber, and a tap on a number shows its card. The numbers are in the dialog, so Tab reaches them.
- While they are open, the seat sheet, zoom buttons, legend and section price are hidden, and the map is `inert`.
- The labels stay on the map, so that the prices stay on the overview. The handoff hides them here.
- "Karşılaştır" stays beside ✕, although the handoff has no such button: without a selection it is the only way to Compare.

**Decision: Compare and the summary on a phone.** (session 9, backlog 4 and 10)

- (Replaced below, "three phone screens".) Compare is a tab list with one card. The view is one canvas, so it stays where it is and its camera moves to the place of the tab. The plan inset is left out, as in the seat sheet.
- A tab is named "C · 9", "Sağ Yan" or "Ayakta"; two places of one side block also get their row.
- The button is "Bununla kal" or "Bu yere geç", and "Bu yeri seç" when nothing is selected.
- (Replaced below, "the desktop screens".) The summary view is 240 px high, without the plan inset. The total and "Demoyu tamamla" are a row that sticks to the bottom; the split above it has no total.

**Decision: the desktop shell.** (session 10, backlog 6)

- The venue and Compare have the header of the site, with "← Etkinlik", the event, date and venue. The breadcrumb is gone.
- "Blok ▾ · Sıra ▾ · Koltuk ▾" are always there. Blok ▾ selects a place, as on a phone. Sıra is on in an open section, also without a seat, and then takes the middle of the row. Koltuk is on with a seat.
- The list of sections for the keyboard (`SectionList.vue`) is gone on both layouts. Blok ▾ is the way in, and gets the focus when a section or panel closes. A sold-out section cannot be opened from it.
- \+ and − are 1, 1.4 and 1.9 times the overview, or the open section's own view. They never pass 74 px per metre, so a section, which is close already, has one or two steps. A button with no step left is dimmed and `aria-disabled`; in a section − is on, because it leads back to the overview. They come after the toast in the page, so that Tab reaches "Oraya yerleştir" first.
- The legend is one line at the bottom left, with the open section's price and the two actions above it. The overview has the "Nereden izlemek istersin?" card instead of the actions.
- From 761 to 1180 px there is no handoff screen: the legend is shorter, and the overview leaves 180 px at the bottom, so that the card covers no price.

**Decision: the desktop panel.** (session 11, backlog 7)

- The view takes what the text under it leaves: 835×566 px at 1440×900.
- The category and rating are under the title, and the chips no longer hold the rating. "Devam et" is the only filled button; "Detaylar" and "Karşılaştır" are words. (Changed below, "the desktop screens": "Karşılaştır" is an outlined button.)
- "Kısıtlı görüş" has the bars and colour of `RatingChip` in the panel, the suggestions and Compare. (Now every rating has its bars, on every screen.)
- (Changed below, "the desktop screens".) In Compare the button of the current place is faded.

**Decision: the event page.** (sessions 12 and 13, backlog 9)

- There is one "Yerini seç" on the screen at a time. On a phone it is in the bar, which shows from the start. On desktop it is in the hero, with the price, and the bar comes once the hero is gone (before: after 70% of the first screen). The button at the end of the page is gone.
- On a phone the name stands in front of the crowd, without the cut-out heads. On a short screen the photo shrinks, so that the name stays under the bright stage screen.
- The header names the event and its date. Up to 370 px wide only the mark fits; the hero has both facts on the same screen.
- Passed hours are filled dots. ADR-11 has the change of the hours.

**Decision: three phone screens.** (v1.5: suggestions, Compare and the ticket)

- They fit without scrolling at 390×675 and 375×600, the room between the bars of a browser. When the height changes, only the seat views grow or shrink.
- The suggestions have a row of their own in the place of the selectors, and a flat map of the whole venue: dim blocks, the suggested ones in the colour of their category, "Sahne", and the sight cone of the active one. There are no names and prices on it, because the overview is not in use and each card has its price. The overview itself keeps them.
- Each place has a numbered label at the side of the map (`tags.ts`). It takes the shortest lines for which two labels on one side are 44 px apart, and none covers a place or the stage.
- Compare shows every place at once, without tabs: the reference on top, the two others under it. The current place is always the reference, with an amber frame and "Şu anki seçimin". Without a selection it is "En iyi görüş", and nothing is amber.
- The others have exactly two difference lines, which never wrap: the bars of the place with "Daha iyi görüş", "Aynı görüş" or "Daha zayıf görüş", by the level of the rating, and the price difference or "Aynı fiyat". The words are in the ink of the card; only the bars have the colour of the rating. A screen reader also hears the place's own rating. The reference has its rating in full.
- Which places Compare shows is unchanged (`compareList`, in parity with the prototype): the suggestion most like the current place is left out, so the cheapest one can still show. The words of `compareDifferences` stay in the engine for the parity test; no screen shows them.
- A view is never closer than the seat is. In Compare, on the cards of the suggestions and behind the ticket, the lens gets wider until the whole stage is in the picture, with each side screen of which the seat sees 8% or more, the limit of the chips (`lens.ts`). A taller box shows more sky and crowd. In Compare the middle of the stage is halfway up the picture, so there is less dark ground below it; the lens is the same. The other views keep their lens.
- That lens stops at 110°, because a flat picture stretches at its edges. Every seat has the whole stage. Of 2,012 seats, 124 in the front rows of A, D and E lose the outer part of a side screen, and close to the stage the standing area loses the ends of the stage.
- A restricted view says on the picture what it hides, with the words of its chip.
- "Bununla kal" is white with a dark border: faded, it looked switched off. The buttons in Compare name their block, with endings written out by block ("C Blok'a geç").
- The end of the flow is the view from the seat with a ticket in front of it, 196 px high for any group. Its barcode means nothing and is hidden from screen readers.

**Decision: the desktop screens.** (v1.5: the design of the phone screens on desktop)

- The suggestions are a panel in the place of the seat panel, instead of a sheet at the bottom: three cards, 520 px wide, and down to 400 px in a narrow window. Below 880 px the map beside it would be under 480 px, so the screen of a phone shows there.
- The map is the drawn venue with its stage, so it does not need the word "Sahne". Only the three suggested blocks have a colour, and as on a phone there are no names and prices on it: each card has its price, and the overview is not in use. The labels are beside their places (`placeNearTags`), off the suggested blocks, the sight cones and the stage.
- The pointer or the focus on a card or a label makes that place active. The current place is active first if it is a suggestion. It keeps its amber frame when another card is active. A click anywhere on a card selects its place, or keeps the current one: the click area of its button is the whole card, so a card still has one control. On a phone only the button selects, because the cards are swiped.
- The panel is not modal: the selectors and the group size stay in use. A new size gives new suggestions, without the toast about the refitted place, which would cover the map; a screen reader hears that they changed. A block, row or seat closes the panel. The seat panel, the zoom buttons, the legend and the actions are hidden.
- On close the map returns to the camera it had, also after a zoom by hand. A phone returns to the usual camera of the section.
- Compare has three equal cards with the parts of the phone: the current place first with an amber frame, or "En iyi görüş" without a selection, and two difference lines on the others. The category and the chips are gone, and the plan is beside the lines.
- The three views share one lens, so a farther seat shows a smaller stage. It is the widest that one of them needs, at most 90° (`sharedReach`). Every numbered seat has the whole stage in it. Where it stops at 90°, a close seat can lose the outer part of a side screen; for one person that is so for 214 of 1,100 selections.
- Below 1,280 px the price is under the name, and below 1,024 px Compare shows the cards of a phone.
- The confirmation is the view from the seat over the whole width, and the ticket of the phone under the stage, 580 × 220 px for any group. The blue page, the tilted ticket and the sentence about the demo are gone; the ticket itself says that it is a demo. It lands without a turn. Below 1,024 px the title is over the ticket and the button under it.
- The summary answers one question: the right place, the right date, the right price? It has the view, the place, the size of the group ("5 kişi, yan yana"), the event with its date and venue, the price, and the button. The standing area has the size in its title and not again. The rating and the features of the view are gone: they helped to choose. Only a restricted place has a line, with its bars and what the view hides (`warningOf`).
- On desktop the view takes the whole height, and the card beside it is as high. It also has the plan and the four times of the night, one under the other; a phone has only the hour of the show, in the line of the date. The spare height is the same between all groups of the card. In a low window the plan shrinks first and goes under 60 px, and then the times go, so that the price and the button stay. The start is always there: without the times it is in the line of the date, as on a phone. Below 1,024 px everything is one column without the plan and the times, and 22 px are between the place and the event, so that three groups are clear: place, event and price. In a window under 640 px high it is 12 px, and the view gets the difference. Nothing scrolls down to 375×600: the view takes what the words leave.
- For the standing area the picture of the summary looks up a little: the scene is lower by up to 12% of the height, through the same lens, so less of the dark backs is in it. In a low picture it is less, so that the band stays in it.
- In the seat panel "Karşılaştır" is an outlined button as high as "Devam et", and "Detaylar" stays a word. The rating has its bars, and the features are on a pale blue. The layout and the lens of its view are as before.
- On the map of an open section "Bana öner" has an icon and is the button that stands out, on desktop and on a phone: blue without a seat, and white with one, because "devam et" is then the only blue button. "Tüm mekân" is always dark. The card of the overview is unchanged (with a seat there is another one: "the selection on the overview", below).
- On the flat map of a phone "Sahne" is in the middle of the stage. The cone of a seat beside the stage ends on a line across it; then the word is in the free back corner on the far side.

**Decision: the selection on the overview.** (v1.5) Zooming out used to leave the seat on the map while the selectors, the price and "Devam et" were gone, so nobody could tell whether it was still selected.

- The rule: zooming out never cancels the selection, whether by "Tüm mekân", −, the wheel, a pinch, ←, Esc or Back. Only ✕, another seat or "Baştan başla" changes it. A new group size refits it, as everywhere.
- So the section is a layer of its own, without its seat. Back and ← close the section; Forward opens it again with the seat that is selected then. A reload and the way back from the summary show the overview with its seat.
- The seat and its cone stay on the map and the selectors show the place. Blok ▾ with the same block, a tap on the seat, and the ways below go back to it. A new group size stays on the overview.
- On a phone the seat sheet is small there, with a ✕ that only the overview has. Opening the sheet goes back to the seat. The height from the section is kept for the way back. The legend, the hint and the name of the event beside ← make room.
- On desktop the seat panel stays closed, so that the map is visible. A card takes the place of "Nereden izlemek istersin?": the place, its rating with bars, the price, "Bu 2 yerle devam et", "Koltuğa dön" and ✕.
- "Bana öner" is white, as with any selected seat. On desktop it is above the legend, where an open section has it.
- The map fits what the sheet or the card leaves, so neither covers a price. Beside the card nothing of the venue runs off, and on a phone it gets smaller when the seat is in the outer part of F or K, which is off the screen otherwise. The first step of + and − is this map.
- A label that would cover the selected seat moves the shortest way off it (`labelShift.ts`). The other labels stay, and without a seat nothing moves. In the front corners of A and E two labels of the desktop can touch by up to 15 px at 1280×720, where some do without a seat too.
- After ✕ the seat, its cone and the place in the selectors are gone, and the usual overview returns. The focus goes to Blok ▾.
- A screen reader hears "Tüm mekân" with the selected place on the way out.
- "Devam et" is there whenever a seat is selected, also while another section is open. A phone then has a slim bar at the bottom (`SeatBar.vue`) with the place, its price, "Devam et" and ✕; the place leads back to the seat. Its room is that of the seat legend, and the price line of the open section stays. Desktop has the card of the overview, and the seat panel is closed.
- The selectors show the open section there, without a row and a seat. A seat chosen in it replaces the selection and opens the sheet or panel. ✕ clears only the selection; the section stays open. A new group size refits the seat without leaving the open section.
- The camera fits the open section into what the bar or card leaves, so none of its seats starts behind them, or behind the zoom buttons, which are side by side over the bar. After a zoom or a drag by hand it can.

**Consequences.** Back returns to the event page only from the overview. Forward and a reload open the suggestions and Compare again; the places in them are calculated, not kept. While "Kaç kişisiniz?" is unanswered no layer is opened from the history. The cross-fade compares paths, so it does not run between layers.

## ADR-20: The show in the seat view

**Context.** The v2 seat view needs real performers, an LED wall that moves, and light in haze. v1 drew the band by code and used a photo for the wall, with the photo's own stage in it. Its haze photo has a hard grey corner.
**Decision.**

- The band is five cut-outs from one supplied sheet (`band.webp`), without the smoke that was baked into it. The keyboard player is new, and the drums stand beside the singer, so that neither hides the other from the middle seats. The side screens show a close crop of the singer.
- The LED wall, beams and haze are drawn by code (`led.ts`, `stageArt.ts`). The map shows the same wall, band and side screens.
- The wall is a calm backdrop: slow, low-contrast colour fields and a faint pixel grid, darker than the key light, so the band stands out as silhouettes. A first version with rays, rings and a bright middle read as a tunnel and overpowered the band.
- In the seat panel the wall plays for 5 s after each arrival, slows down and holds; its last picture is its first. All other views, and reduced motion, show that still picture.
- While only the wall moves, what is behind and in front of the stage is kept as two layers (`ViewLayers`), so those frames redraw the stage only.
- The crowd sheets and `stage-textures` are regraded in `src/assets/venue/`. The files in `design/` stay as they were.

**Consequences.** The haze photo is no longer loaded. The venue pictures are 340 KB instead of 426 KB. The seat view and map baselines change together.

## ADR-21: The brand is a layer

**Context.** The v1.2 handoff ([v1.2-design.md](v1.2-design.md)) draws option A, plain text "biletix · Konsept · Sightline", with its own palette. Option B was an original Sightline identity. Option A was kept: its palette and header layout stay, with a new mark for the product (v1.3.0).
**Decision.**

- Every colour and the font family are in `src/styles/brand.css`, which `tokens.css` imports. Sizes, spacing and motion stay in `tokens.css`.
- The canvas colours are in `src/engine/render/palette.ts`. The handoff's category, standing and map ground colours are in `BRAND` there, drawn as written; the other spec colours are still graded. The seat view keeps its night colour.
- The brand's words are in `src/brand.ts`, and `BrandMark` draws the mark: the plain-text wordmark, then the product's own mark (`SightlineMark`) and name. The mark is the stage, three seat rows that spread from it, and an amber dot for your seat. It is for 24 px and up; `art/app-icon.svg` has the same shapes.
- One ribbon text at every width: "Bağımsız konsept · Biletix ile bağlantılı değildir · Demo veriler". It may wrap below 390 px.

**Consequences.** `brand.spec.ts` rejects a colour literal in components and views, and a brand word outside `brand.ts`. Outside the layer, and to be changed by hand for another brand: the static title and description in `index.html`, the favicon, the share image, and the font name in the engine's canvas text and `fonts.css`. Amber on Category 2 is now 1.1:1 instead of 1:1; the dark outline of the selection still carries it.

## ADR-22: A flight to the first seat

**Context.** The first seat view opens at once, so nothing shows where in the venue the seat is. Stage B planned a camera flight for the 3D renderer, which was stopped (ADR-16).
**Decision.**

- On the first seat selection of a page load, the view starts high and far back, and lands at the seat in 1,150 ms: from 48 m away and 18 m up on desktop, and from 42 m and 16 m in the small picture of a phone. The picture starts 7% lower in its frame, so that the crowd and not dark ground fills the bottom. In the air the foot of the hills fades into the ground. The fade is gone at the seat, so the views from seats are unchanged. It is drawn by the 2D renderer, with the camera of every other view.
- The camera never looks down at the singer by more than 22°. From above, the flat cut-outs of the band and the crowd would show. It comes down late, over the rows behind the seat. For the side sections it starts further round to the front.
- Any press, key or touch, or a new seat, ends it at the seat and still does its own job. The price and the buttons work from the first frame, because only the canvas flies.
- There is none with reduced motion, after a reload with a saved seat, or when the sheet of a phone is small and hides the view.
- The first picture makes the images that later ones copy. While a section is open and nothing moves, they are made in advance, one in each idle moment. What is missing at the selection is made by the first picture, which stands still; the time starts after it. With the CPU slowed 4x, the longest frame at the first seat went from about 270 to 70 ms, and the fly-in of the map did not change.
- The outline drawing shows only while "Çizim" is on. It no longer fades in when the seat changes.

**Consequences.** Seat to seat keeps its times (ADR-17). The flow store remembers that the flight was used, but it is not saved for the tab: a new page load without a saved seat has one again.

## ADR-23: The site is open to search engines, and says it is a concept

**Context.** This replaces ADR-12. Search engines, AI assistants and link previews should be able to find and describe the project. The risk of ADR-12 stays: the site uses another company's brand name, with a fictional event and demo prices.
**Decision.**

- `public/robots.txt` allows everything and links `public/sitemap.xml`, which lists the home page only. There is no robots meta tag.
- The title ends in "(concept)". The description, also of the share card, says that this is an independent concept, not affiliated with Biletix, with a fictional event and no ticket sales. The event page keeps the title in the running app.
- The canonical address is the home page. `/mekan`, `/ozet` and `/onay` stay reachable and are served the same HTML.
- The structured data is a `WebSite` entry. There is no `Event`, `Offer` or `Product`, so that the concert cannot be listed as a real one.
- `index.html` describes the project in a `noscript` block, for readers that don't run JavaScript.

**Consequences.** `indexing.spec.ts` and `shell.spec.ts` check this. A canonical address is a hint, which a search engine may not follow. Some tools that turn a page into text drop `noscript`; they still get the title and the description. The photos of ADR-14 can now be found through the site.

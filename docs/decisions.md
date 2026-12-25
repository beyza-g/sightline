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
**Decision.** Tests import `design/engine.js` and compare the TS port with it. Logic must match **exactly**: an every-seat × N 1–8 sweep and the spec §8 tables. Drawings must match **within tolerance**: 12 key cameras, pixelmatch threshold 0.1, ≤ 0.5% differing pixels.
**Consequences.** `design/engine.js` is read-only. A deliberate change in behaviour updates the oracle expectation in the same PR and is listed as an intended difference (the first is the restricted-price label line).

## ADR-4: Breakpoints follow container width

**Context.** The spec defines its type and breakpoints in `cqw` and container widths (≤ 1180, ≤ 760), not window widths.
**Decision.** CSS container queries on the app container. `useUiStore` mirrors them with a ResizeObserver for logic that needs them (e.g. "tıkla" vs "dokun", label sizes).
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
- Spec §9 gaps 1, 4 and 5: angle-only "Kısıtlı" seats at full price, the Detaylar suffix ("%100'i"), and no loading state.

**Consequences.** `grep TECH-DEBT` lists the debt. Paying an item off changes the oracle expectation (ADR-3) and needs its own PR.

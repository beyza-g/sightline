# Sightline v1.2 plan: the new flow

v1.2 rebuilds the screens to [v1.2-design.md](v1.2-design.md); its Overrides win over its screens. Engine logic, data, prices and recommendation rules do not change. This plan replaces sessions U1 and U2 and the v1.2.0 row of [plan-v2.md](plan-v2.md). Stage B (WebGL) follows afterwards, unchanged. Stack and rules are in [CLAUDE.md](../CLAUDE.md).

## Decisions

**Decided 2026-12-27**

| Topic                  | Decision                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session 1              | Palette, the mark "biletix · Konsept · Sightline" and the shorter ribbon text change. Layout does not                                                                  |
| Proposal A (backlog 1) | Replaced: on touch, one tap selects the nearest place that fits. Mouse and keyboard stay as they are                                                                   |
| Proposal B (backlog 2) | Approved: Back closes one layer, in the order of Esc                                                                                                                   |
| Motion                 | Handoff times for the sheet (300 ms), swipe (240 ms) and zoom buttons (320 ms). Fly-in, return and step buttons keep ADR-17. Toast: 3.2 s, or 7 s when it has a button |

**Settled here from the documents. Any of these can be overruled before its session starts.**

| #   | Conflict or gap                                                                                                       | This plan                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Proposal C (backlog 4) wants two compare views on screen; the handoff has three tabs and one full card                | Handoff. New rule: one tap switches place, and the view stays at the same spot on screen                                           |
| 2   | Proposal D (backlog 9) wants a switch at the midpoint; the handoff wants the old text gone before the new one appears | Both: at the midpoint a short timed fade out, then in. It does not follow the scroll, so it cannot stop halfway                    |
| 3   | Backlog 3 wants the seat view at 40% of the screen height; the handoff's is about 24%                                 | Handoff. New rule: full card width, and only ↑ ↓ on it, at the right edge                                                          |
| 4   | Backlog 10 wants a summary view of at least 240 px; the handoff's is about 165 px                                     | 240 px. The handoff's screen has the room                                                                                          |
| 5   | Backlog 5 wants the mobile venue at 40% of the height; its width limits it to about a third today                     | Session 4 tries tilt and crop, and the choice is made from screenshots. No label may leave the screen                              |
| 6   | The mobile screens show no "Çizim", plan inset or ✕                                                                   | "Çizim" moves next to "Detaylar" in the full sheet. The map replaces the inset, and ← replaces ✕                                   |
| 7   | Esc closes the section and its seat together; there is no layer for the seat alone                                    | Back and the ← of the top bar do the same                                                                                          |
| 8   | The handoff lets reduced-motion scenes change without a transition; the app has no sticky scenes then (ADR-11)        | ADR-11 stays. It is the calmer of the two                                                                                          |
| 9   | The handoff's palette is final colours; the app grades its spec colours (`grade()`)                                   | Drawn as written, not graded. The "Previous" column is not the live app's palette, so session 1 compares with `tokens.css` instead |

Card titles stay "En iyi görüş", "Dengeli" and "En uygun fiyat": they come from the engine. New strings from the handoff count as approved; any other new string needs approval.

## Every session

Order of work: branch from `main`, build, check, PR. On top of its own checklist, a session is done when:

- [ ] `type-check`, `check:lint`, `format:check`, unit tests and e2e pass (Chromium, Firefox, WebKit)
- [ ] `check:size` passes: initial JS ≤ 250 KB, and the engine is not in it
- [ ] axe finds nothing serious; each new control works by keyboard and has a reduced-motion path
- [ ] The PR has screenshots at 390×844 and 1440×900 next to the handoff's, and 320 px does not overflow
- [ ] The size not being redesigned looks the same as before
- [ ] Colours come from tokens only, so that brand B stays a token and `BrandMark` change
- [ ] Changed behaviour is in its ADR

**Baselines.** Run the Baselines workflow on the branch; the images are approved before they are committed, and only the listed ones are. The workflow writes all 13, so an unlisted one that differs is a bug. The three map tests that fail on macOS say nothing; CI decides.

**ADRs.** 21 (new): the brand layer. 19 (reserved in plan-v2): interaction changes, extended by sessions 2 to 7. 17: amended with the motion values.

## Overview

| #   | Branch                    | Work                                            | Backlog | Baselines     | Model  |
| --- | ------------------------- | ----------------------------------------------- | ------- | ------------- | ------ |
| 1   | `feat/v12-brand-tokens`   | Brand tokens, `BrandMark`, ribbon               |         | 5 map, 2 plan | Sonnet |
| 2   | `feat/v12-back-layers`    | Back closes a layer                             | 2       | None          | Opus   |
| 3   | `feat/v12-selectors`      | Mobile top bar: Blok, Sıra, Koltuk, people      |         | None          | Opus   |
| 4   | `feat/v12-mobile-map`     | Mobile overview, labels, legend, section price  | 5, 6    | 1 map         | Opus   |
| 5   | `feat/v12-touch-zoom`     | Zoom buttons, touch picking                     | 1       | None          | Opus   |
| 6   | `feat/v12-sheet`          | Bottom sheet with three heights                 | 3       | None          | Opus   |
| 7   | `feat/v12-swipe`          | Swipe to the next seat                          | 3       | None          | Opus   |
| 8   | `feat/v12-mobile-suggest` | Size question and suggestions on mobile         | 7       | None          | Sonnet |
| 9   | `feat/v12-mobile-compare` | Compare and summary on mobile                   | 4, 10   | None          | Sonnet |
| 10  | `feat/v12-desktop-shell`  | Desktop header, controls, legend, overview card | 6       | None          | Sonnet |
| 11  | `feat/v12-desktop-panel`  | Desktop panel, suggestions, compare             | 7       | None          | Sonnet |
| 12  | `feat/v12-event-hero`     | Event header, hero, sticky bar                  |         | None          | Sonnet |
| 13  | `feat/v12-event-story`    | Event timeline and preview; release v1.2.0      | 9       | None          | Opus   |

Backlog 8 shipped in v1.1.0. `main` stays releasable throughout: each session leaves a complete flow at both sizes.

## Session 1: brand tokens, BrandMark, ribbon

**Goal.** Everything brand-specific sits in one place, with option A as the default. The palette, the mark and the ribbon text change; layout does not.

**Files**

- `src/styles/brand.css` (new): option A's colours and the font family. `tokens.css` refers to it.
- `src/brand.ts` (new): wordmark, tag, product name and the one ribbon text. `RIBBON_SHORT` and `event.wordmark`/`tag` leave `copy.ts`.
- `BrandMark.vue`, `AppRibbon.vue`.
- Colour literals become tokens in `EventHero`, `TimelineStory`, `PreviewScene`, `VenueHeader`, `GroupSizeDialog` and `SeatLegend`.
- `src/engine/render/palette.ts`: map ground, category, standing and label colours. The seat view keeps its own night colour.
- `CLAUDE.md` (ribbon rule), `docs/decisions.md` (ADR-21).

**Tests**

- `palette.spec.ts`: the new values, equal in `tokens.css` and `palette.ts`. The contrast rules stay; a first calculation of the main pairs passes them.
- New unit test: no colour literal in `src/components` or `src/views`, and no brand text outside `brand.ts`.
- `App.spec.ts` and `shell.spec.ts`: one ribbon text. It fits one line at 390 px and may wrap at 320.

**Baselines.** The five `map-*` and two `plan-*`. The six `view-*` must not change.

**Model.** Sonnet: many small, similar edits with tests to catch mistakes.

**Done**

- [ ] Changing `brand.css`, `brand.ts` and `palette.ts` alone recolours and renames the app (tried once, not committed)
- [ ] Before and after screenshots differ only in colour, mark and ribbon
- [ ] The seven baselines are approved

## Session 2: Back closes one layer

**Goal.** Browser and Android Back close compare, then suggestions, then the section with its seat, and only then leave the venue.

**Files.** `src/composables/useLayerHistory.ts` (new), `VenueView.vue`, `flow.ts` (reuse the order in `closeLayer`), `crossFade.ts` (no cross-fade within `/mekan`), ADR-19. Use the router's history state, not `pushState` beside it.

**Tests**

- Unit: open and close in every order; closing with a button leaves no extra history entry.
- e2e at both sizes: Back through each layer, Forward, reload with a layer open, and return from `/ozet`.

**Baselines.** None.

**Model.** Opus: history, router and store have to stay in step.

**Done**

- [ ] From compare, Back never skips to the event page
- [ ] Esc, ← and Back all end in the same state, as do the close buttons of the suggestions and compare. The seat panel's ✕ only removes the seat (ADR-19)
- [ ] Focus lands where Esc puts it

## Session 3: selectors and people chip on mobile

**Goal.** The mobile top bar of the handoff: ←, Blok ▾ · Sıra ▾ · Koltuk ▾ and "2 kişi ▾".

**Files**

- `src/engine/options.ts` (new, pure): sections with prices, rows with room, and the groups of a row for a size. Built on `groupAt` and the row matching inside `stepRow`.
- `SelectMenu.vue` (new, listbox), `SeatSelectors.vue` (new), `PeopleMenu.vue` (new), `VenueHeader.vue`, `copy.ts`.
- `e2e/helpers.ts` (new): shared `openVenue`, `openSection` and `pickSeat`, so later sessions change one file.

**Rules.** Without a seat only Blok shows, and in the standing area too. A new row keeps the relative place, like ↑ ↓. Sold-out B is listed as "Tükendi" and cannot be chosen. Wheelchair seats are listed by name. Blok shows the price and "Kısıtlı … ₺'den".

**Tests**

- Unit: for every section, row and size 1 to 8, the options equal the groups `groupAt` accepts. Oracle tests unchanged.
- Component: arrow keys, Home, End, typing a letter, Esc, focus return.
- e2e at 390: reach D7 3–5 with the selectors alone; change people from the chip; the bar fits at 320.

**Baselines.** None.

**Model.** Opus: accessible listboxes and new engine queries.

**Done**

- [ ] Any bookable place can be reached with the selectors only
- [ ] The map, title and selectors always name the same place
- [ ] Esc closes an open menu before any layer

## Session 4: the mobile map

**Goal.** The overview is larger and readable, and prices stay visible in an open section (backlog 5, 6).

**Files.** `MapView.ts` (`overview()` for narrow boxes), `render/map.ts` (narrow labels: "◐ 1.150"), `VenueMap.vue` (insets), `MapKey.vue` and `SeatLegend.vue` (one line), `BottomActions.vue` (blue "Bana öner" with its hint), a section price line in the mobile layout, ADR-19.

**Tests**

- `mapView.spec.ts`: mobile labels do not overlap and stay on screen. The mobile overview hit test stops using the oracle's camera; the rest stays.
- `contrast.spec.ts`: legend, hint and price line over the map.
- e2e at 390 and 320: the open section shows its price and restricted price.

**Baselines.** `map-overview-mobile`. The desktop overview must not change.

**Model.** Opus: camera, label and hit-test geometry.

**Done**

- [ ] The camera is chosen, and its share of the screen height is in ADR-19
- [ ] Every price from the old overview is still on it
- [ ] The section price line's text is approved

## Session 5: zoom buttons and touch picking

**Goal.** Visible + / − on mobile, and a tap that always finds a place (backlog 1).

**Files.** `MapView.ts` (zoom steps, pan above 1×, pointer type in `click`), `ZoomControls.vue` (new), `VenueMap.vue`, `flow.ts`, ADR-19, ADR-17.

**Rules.** Steps are 1, 2, 4 and 7 times the overview. − at the lowest step returns to it. Above 1× the overview can be dragged, and tapping a block still opens it. A touch tap takes `nearestGroup` in the open section when the seat is sold or the group does not fit. A wheelchair seat is chosen only by tapping it.

**Tests**

- `mapView.spec.ts`: steps and limits, reduced motion, pan at 2×; touch on a sold seat picks; mouse on a sold seat still offers.
- e2e at 390: + and −, tap a sold seat, tap between two rows. The page scale stays 1.

**Baselines.** None.

**Model.** Opus: input handling that already has several special cases (ADR-7).

**Done**

- [ ] No tap on an open, bookable section goes unanswered
- [ ] Pinch, wheel and drag tests pass unchanged
- [ ] Tried on a real phone

## Session 6: the bottom sheet

**Goal.** The seat panel on mobile becomes a sheet with three heights that leaves the map usable (backlog 3).

**Files**

- `BottomSheet.vue` and `useSheetSnap.ts` (new; the snap rules are pure functions).
- `SeatSheet.vue` (new, mobile). `SeatPanel.vue` keeps desktop; what both need moves to a composable.
- `VenueMap.vue`, `flow.ts` and `keepFlow.ts` (last height), ADR-19, ADR-17.

**Rules.** Small is 166 px, half is 416 px but at most 62% of the viewport, full is `100dvh − 96px`. The 90 px price row never moves. The first selection opens half; later ones keep the last height. The map camera follows small and half only, so opening the full sheet does not move it. The handle is a button (tap: small, half, full, half) with `touch-action: pan-x pinch-zoom`.

**Tests**

- Unit: nearest height, the 0.5 px/ms flick, limits on 568, 667 and 844 px screens.
- e2e at 390 and 320: drag, tap and keyboard on the handle; the map still pans above the sheet; a reload keeps the height; "Devam et" stays on screen at each height.

**Baselines.** None.

**Model.** Opus: gestures, focus and camera insets together.

**Done**

- [ ] The price row's position is identical at all three heights
- [ ] Only the full sheet shows chips, "Detaylar", "Çizim", the price split and compare
- [ ] Dragging animates `transform` only, at 60 fps with the CPU slowed 4×
- [ ] Tried on a real phone

## Session 7: swipe to the next seat

**Goal.** On mobile, swiping the view moves to the next seat, and ↑ ↓ change the row.

**Files.** `SeatView.ts` (hold the camera between two places), `useSeatSwipe.ts` (new), `SeatViewCanvas.vue`, `SeatSheet.vue`, `base.css` (`touch-action: pan-y pinch-zoom` on the swipe area only), `copy.ts`, ADR-17.

**Rules.** The camera moves between the two seats, so every frame is a true view. It commits at 22% of the width or 0.45 px/ms and settles in 240 ms. At the end of a row it follows the finger at 22% and returns. In the standing area a swipe is a 1.4 m step. ↑ ↓ are 34 px with a 44 px touch area. Koltuk ▾ and the arrow keys are the ways without a gesture. The standing steps' screen reader text loses "1,4 metre", because metres belong under "Detaylar".

**Tests**

- Unit: thresholds, resistance, direction in Sağ Yan (its numbers run the other way), a new swipe during a settle.
- e2e at 390: three quick swipes move exactly three seats. The quick-tap test of PR #25 moves to ↓; its `touch-action` check stays.

**Baselines.** None.

**Model.** Opus: gesture and camera timing.

**Done**

- [ ] Quick swipes neither skip nor double a seat
- [ ] The sheet still scrolls when a drag starts on the view, and pinch zoom works
- [ ] Reduced motion jumps to the new seat on release
- [ ] Tried on a real iPhone

## Session 8: size question and suggestions on mobile

**Goal.** "Kaç kişisiniz?" as a bottom sheet, and "Sana 3 öneri" as a carousel linked to the map (backlog 7).

**Files.** `GroupSizeDialog.vue`, `SuggestionsSheet.vue`, `SuggestionCard.vue`, `SuggestionMarkers.vue` (new: numbered buttons over the canvas, placed with `projection()` like the focus ring), `VenueMap.vue`, `copy.ts`.

**Rules.** The question is asked once. CSS scroll snap does the carousel. The marker of the card in view is amber, and tapping a marker shows its card. "Kısıtlı görüş" has the warning style of `RatingChip`. Fewer than three suggestions show fewer cards and dots.

**Tests.** e2e at 390 and 320: card and marker stay in step both ways, "Bu yeri seç" opens the sheet, the warning style shows. Existing suggestion tests keep their places and prices.

**Baselines.** None: the markers are HTML.

**Model.** Sonnet: known patterns on finished parts.

**Done**

- [ ] All three markers are visible above the sheet
- [ ] Places and prices equal `recommend()`
- [ ] "Kısıtlı görüş" is recognisable without colour

## Session 9: compare and summary on mobile

**Goal.** Compare with three tabs, and a summary with a larger view and a fixed price row (backlog 4, 10).

**Files.** `CompareOverlay.vue`, `CompareColumn.vue`, `SummaryView.vue`, `TicketCard.vue`, `PriceSplit.vue`, `HoursRow.vue`, `copy.ts` (short tab names such as "C · 9").

**Rules.** The tabs are a real tab list. The first is the current choice, and the others give their differences in words (`compareDifferences`). The summary view is at least 240 px high.

**Tests.** e2e at 390 and 320: switch tabs by tap and arrow keys, the view keeps its position, choose and keep, Back. `checkout.spec.ts`: the whole flow at 390, not only 1440.

**Baselines.** None.

**Model.** Sonnet: layout on existing data.

**Done**

- [ ] One tap switches place without moving the view
- [ ] The total and "Demoyu tamamla" stay on screen, and the split adds up to the total
- [ ] The whole mobile flow has been gone through by hand on a phone

## Session 10: the desktop shell

**Goal.** The desktop venue gets the header, selectors, zoom buttons, one-line legend and "Nereden izlemek istersin?" card.

**Files.** `SiteHeader.vue` (shared by event, venue and compare; "← Etkinlik" leads back), `VenueHeader.vue`, `SeatSelectors.vue`, `ZoomControls.vue` (1, 1.4, 1.9×), `MapKey.vue`, `SeatLegend.vue`, `BottomActions.vue`, `OverviewCard.vue` (new), `VenueMap.vue`, `VenueView.vue`. `SectionList.vue` goes: Blok ▾ replaces it for the keyboard.

**Rules.** Sıra and Koltuk are off until a block is open. The section price line shows here too (backlog 6). Widths from 761 to 1180 px have no handoff screen: same parts, with the legend shortened.

**Tests.** The header moves the map, so the fixed click points in `venue.spec.ts` become points from `projection()` or selector steps. The keyboard-only and Esc tests go through Blok ▾. Contrast at 1440. Layout checks at 1440, 1180 and 761.

**Baselines.** None: the visual cameras do not include the page's insets.

**Model.** Sonnet: assembles parts from sessions 3 to 5. Move to Opus if the keyboard flow does not survive the removal of `SectionList`.

**Done**

- [ ] The whole selection still works with the keyboard only
- [ ] No official logo, menu, search, account or cart
- [ ] No control covers a price label at 1440×900

## Session 11: desktop panel, suggestions and compare

**Goal.** The large view with the calmer information panel, and the matching suggestions and compare screens.

**Files.** `SeatPanel.vue`, `ViewChips.vue`, `RatingChip.vue`, `SuggestionsSheet.vue`, `SuggestionCard.vue`, `CompareOverlay.vue`, `CompareColumn.vue`, `BottomActions.vue`.

**Rules.** At 1440×900 the view is about 835×566 px and the panel 238 px. There is one blue button; chips, "Detaylar" and "Karşılaştır" are secondary. The four step buttons, "Çizim", the plan and ✕ stay on the view. "Kısıtlı görüş" has the warning style everywhere (backlog 7).

**Tests.** Existing panel, suggestion and compare tests with the new layout. New: view size at 1440, and every button on screen at 1440×700.

**Baselines.** None.

**Model.** Sonnet: layout and styles.

**Done**

- [ ] One primary button per place
- [ ] Opening "Detaylar" does not move the primary button off screen
- [ ] Summary and confirmation at 1440, which have no handoff screen, are checked with the new header and palette

## Session 12: event header, hero and sticky bar

**Goal.** The first screen of the event page as in the handoff.

**Files.** `EventHero.vue`, `SiteHeader.vue`, `StickyBar.vue`, `EventView.vue`, `PracticalAnswers.vue`, `copy.ts`. The hero photo and its foreground cut-out exist already; no new image.

**Rules.** The hero is 100svh including the ribbon, with its text aligned to the bottom. On mobile the bar shows from the start and holds the only "Yerini seç". On desktop the hero has price and button, and the bar appears after it.

**Tests.** `event.spec.ts`: bar visibility per size, and one visible "Yerini seç" at a time. At 390×844, 390×664 and 320×568 the name, date, place, hour, price and button are on the first screen. The "from" prices still match the geometry.

**Baselines.** None.

**Model.** Sonnet: layout with clear measures.

**Done**

- [ ] The name does not lie over the bright stage screen
- [ ] Lighthouse performance ≥ 0.9 at both sizes
- [ ] The hero is still the largest paint, and the entrance does not delay it

## Session 13: event timeline and preview, release

**Goal.** A shorter story whose text is readable wherever the scroll stops (backlog 9), and v1.2.0.

**Files.** `timeline.ts`, `TimelineStory.vue`, `PreviewScene.vue`, `copy.ts` (captions in two lines), `useScrollScene.ts` if needed; `README.md`, `docs/hero.gif`, `public/og-image.png`, ADR-11.

**Rules.** Scroll lengths: one screen plus 3 × 260 px (mobile) or 3 × 480 px (desktop) for the timeline, and 2 × 280 or 2 × 480 px for the preview. Passed hours are filled dots. The preview keeps the live, continuous camera. Reduced motion keeps ADR-11's plain steps.

**Tests**

- `timeline.spec.ts`: one active hour at every progress value, changing at the midpoints.
- `event.spec.ts`: stop at 40 scroll positions; after the fade exactly one text is fully visible. Page length at 390 is about 5.6 screens. The preview still rests off screen.

**Baselines.** None. The `view-*` images must not change.

**Model.** Opus: scroll-driven timing on phones.

**Done**

- [ ] No two hours are ever readable at once, also when scrolling back
- [ ] README, GIF and share image show v1.2
- [ ] The full flow passes at 320, 390, 761, 1180 and 1440, and on a real phone
- [ ] Every backlog item is met or its changed rule is in ADR-19
- [ ] The release is approved: **v1.2.0**

## Risks

- **Brand B.** A different font can change text widths. Sessions 3 and 10 leave room in the top bars, but B still needs its own look at labels and baselines.
- **Mobile overview.** 40% of the height may not be reachable without cropping the venue (session 4).
- **e2e churn.** Sessions 3 and 10 touch most venue tests. The shared helpers limit it; test changes go in their own commit.
- **Emulation.** iOS gestures and zoom are not fully emulated, so sessions 5, 6, 7 and 13 need a real phone.

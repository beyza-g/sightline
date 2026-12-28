# v2 backlog

Design critique of the full flow at 1440 and 390 wide, ordered by user impact.

**Done:** all ten. Item 8 shipped in v1.1.0, the others in v1.2.0 ([plan-v2.md](plan-v2.md), §6).

1. **[390, seat map]** Seats are about 15 px apart and one tap places the group, so picking the intended seat by finger is hit and miss.
2. **[390 and 1440, venue]** Browser or Android Back from an open section or seat panel leaves the venue for the event page instead of closing one layer.
3. **[390, seat panel]** The seat view, the reason to choose here, is a short strip crowded by the plan inset, Çizim, ✕ and four step buttons, with two more buttons just above it.
4. **[390, compare]** Columns stack one per screen, so two views cannot be seen together and comparing relies on memory.
5. **[390, venue overview]** The map uses only about a quarter of the screen height, leaving 10 px labels packed together with empty space above and below.
6. **[390 and 1440, open section]** Prices vanish once a section is open, so on touch a seat's price shows only after placing the group there.
7. **[390 and 1440, suggestions]** "Kısıtlı görüş" on the cheapest card is the same small grey text as "Mükemmel görüş", so the trade-off is easy to miss.
8. **[390 and 1440, seat map]** Sold seats are small dark dots on dark terraces that are barely visible, so a row's gaps and a sold-out block are hard to read.
9. **[390 and 1440, event timeline]** Stopping the scroll between two hours leaves the time and text half faded over the photo and hard to read.
10. **[390, summary]** The final check shows the view only 170 px high with the plan inset over it, too small to confirm the band and obstructions.

## Brand

Brand decision: keep the current palette, header layout and the map view cone.

- **B1 Mark (done, v1.3.0):** replace the current Sightline mark in `BrandMark` with a new one:
  seat rows spreading out from the stage like a sound wave (a small stage bar on
  top, three arcs opening below it, an amber dot for your seat). Flat, current
  palette, must read at 24 px; also use it for the app icon. The favicon is a
  simpler drawing for 16 px: the stage bar and two thicker arcs, no dot. Reference: identity canvas round 1, direction
  "Elektrik modern" (mark only, not its colours or type).
- **B2 Ticket on summary/confirmation (done, v1.3.0):** seat view on top, large seat numbers
  below, a perforated edge between them, "Demo bilet, girişte geçerli değildir"
  kept. Current palette and type. Reference: identity canvas round 2, Encore
  Press ticket (layout only).

## For v1.4.0

- **README GIF (done):** `docs/hero.gif` shows the new mark, the flight to the
  first seat and the ticket. No script makes it.
- **View cone (done):** no dashed centre line inside the cone, on the map and the mini
  map. The cone itself stays. Only the mini map drew the line (`plan.ts`), so
  the `plan-*` baselines change with it.

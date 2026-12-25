# Handoff: Gitmeden Bil, NOVA ECHO

A ticket flow where you see the view from your seat before you buy. Independent design concept, not affiliated with Biletix. The event, venue, prices and seats are fictional.

## What is here

| File | What it is |
|---|---|
| `spec.md` | Tokens, motion, states per screen, rating and price rules, edge cases, test values, known gaps |
| `engine.js` | Venue, group and view engine. ES module, no dependencies, commented |
| `venue-geometry.json` | 13 sections, 2012 seats, standing area, stage, screens, towers, sound desk. Metres |
| `copy-tr.md` | Every Turkish string by screen |
| `assets.md`, `assets/` | 12 images: what, where, source |
| `screens/` | 7 artboards and 12 states as PNG. Desktop 1440×900, mobile 390×844 at 2x |

## User flow

1. Event page: the poster screen, then "Yerini seç" at any time.
2. Scrolling tells the night hour by hour, previews the view, answers practical questions.
3. "Yerini seç" opens the venue and asks "Kaç kişisiniz?" (1–8).
4. The whole venue shows with a price on every section.
5. Clicking a section moves the camera into it.
6. Hovering shows the group as one block; clicking places it. No room: the nearest place is offered.
7. The panel shows the view from that seat, a rating, three words about it and the total.
8. Steps move the group, "Bana öner" suggests three places, "Karşılaştır" shows them side by side.
9. The summary shows view, seats, hours and the price split. "Yeri değiştir" goes back.
10. "Demoyu tamamla" ends in a demo ticket. No payment, no real ticket.

## Where to start

1. Read `spec.md`, then look through `screens/`.
2. Serve the folder over HTTP. The engine needs `venue-geometry.json` and the six engine images in `assets.md`.
3. Check the logic against the reference results in `spec.md`, section 8. That part runs in Node without a browser.
4. Build the screens around the engine. It draws the map, preview and inset; everything else is normal UI.
5. Decide on the open points in `spec.md`, section 9.

`engine.js` is the prototype's engine with readable names, comments and this JSON as input. It was compared with the running prototype: the same results for every seat and group size from 1 to 8, and identical pixels in 130 sampled drawings.

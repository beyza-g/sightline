# Sightline — Biletix, reimagined

**See your seat before you buy it.**

[Live demo](https://sightline-five-tawny.vercel.app) · Independent concept, not affiliated with Biletix. All data is demo data.

![Sightline: pick a group, see the view from your seat, compare places](docs/hero.gif)

## The problem

Three buyer complaints, paraphrased:

1. A seat looks available on the map, but when it's your turn the site says the selected seats are not available.[^1]
2. A group picks seats side by side, but the tickets come out in consecutive rows instead.[^2]
3. For some events you can only pick a block; the seats are assigned automatically, and buyers say they weren't told before paying.[^3]

Industry research on event ticketing UX (Baymard) finds that key decision information is often shown only after the buyer has invested effort.[^4]

[^1]: Şikayetvar: <https://www.sikayetvar.com/biletix/biletixte-tarkan-konseri-icin-koltuk-secimi-sorunu-ve-magduriyet>

[^2]: Şikayetvar: <https://www.sikayetvar.com/biletix/biletixte-yan-yana-koltuk-seciminde-arka-arkaya-yerlesme-sorunu>

[^3]: Şikayetvar: <https://www.sikayetvar.com/biletix/biletixte-oturma-duzeni-ve-gec-destek-sorunu>

[^4]: Baymard Institute: <https://baymard.com/research-articles/event-ticketing-ux-research-launch>

## The idea

Put the view next to the price. Choosing a seat shows the stage from that seat, what is in the way, and what your whole group pays.

## The flow

1. **Say how many.** 1 to 8 people.
2. **Pick a section.** The map shows a price on each one; the camera moves in.
3. **Place the group.** See the view, a rating and the total. Move it, or compare.
4. **Check and finish.** A summary, then a demo ticket. No payment, no real ticket.

The interface is in Turkish.

## Features

- **Group seating:** the group is placed as one block. If it does not fit, the nearest place that does is offered.
- **View preview with plan inset:** the stage as seen from the seat, with a small plan showing where you sit and which way you look. Three short labels describe distance, angle and obstructions or side screens.
- **Suggestions:** best view, balanced, and lowest price.
- **Compare:** up to three places, side by side or in tabs on a phone, with the differences in words.
- **Made for a phone:** the seat view is a sheet over the map with three heights; a swipe on it goes to the next seat, and Back closes one layer at a time.
- **Keyboard-only:** sections, seats and the standing area can all be chosen without a pointer.

## Engineering

### Architecture

```mermaid
flowchart TD
  subgraph vue["Vue"]
    ui["Views and components"]
    stores["Pinia stores: plain UI state"]
  end
  subgraph wrappers["Canvas wrappers"]
    cameras["MapView, SeatView: camera, input"]
  end
  subgraph engine["Engine: TypeScript, no Vue"]
    logic["Logic: venue, sight lines, groups, moves"]
    render["Renderer: Canvas 2D map, seat view, plan"]
  end
  geometry[("venue-geometry.json")]

  ui <--> stores
  ui --> cameras
  stores --> logic
  cameras --> logic
  cameras --> render
  render --> logic
  geometry --> logic
```

The engine sits outside Vue's reactivity (`markRaw`): its objects are cyclic and compared by identity. GSAP animates the DOM; the canvas cameras use their own tweens. Reasons and trade-offs: [docs/decisions.md](docs/decisions.md).

### The prototype is the test oracle

The design handoff includes a working engine, [design/engine.js](design/engine.js). Tests import it and compare the TypeScript port against it.

| Parity | How                                                                    | Pass rule   |
| ------ | ---------------------------------------------------------------------- | ----------- |
| Logic  | Every seat × group size 1–8, sight lines, standing area, scroll camera | Exact match |

Intended differences are written down, for example restricted pricing ([ADR-13](docs/decisions.md#adr-13-every-kısıtlı-seat-has-the-restricted-price)) and the extra price line on map labels ([ADR-10](docs/decisions.md#adr-10-restricted-prices-on-the-labels-and-keyboard-access-to-the-canvas)).

### Visual regression

Thirteen camera positions are compared with committed images; at most 0.1% of pixels may differ, at a per-pixel threshold of 0.05 ([ADR-18](docs/decisions.md#adr-18-pixel-parity-with-the-prototype-is-retired)). To regenerate them after a drawing change, run the **Baselines** workflow on the branch, download its artifact, look at the images and commit them under `e2e/visual/baselines/`.

### CI

GitHub Actions runs on every pull request and on `main`:

- type-check, lint, format check, unit tests, build
- end-to-end and visual regression tests (Playwright, Chromium)
- Lighthouse on desktop and mobile
- commit message check (pull requests only)

### Budgets

| Budget                                     | Limit    | Measured  |
| ------------------------------------------ | -------- | --------- |
| Initial JavaScript, gzip                   | < 250 KB | 75.5 KB   |
| Lighthouse performance, desktop and mobile | ≥ 90     | see below |

### Lighthouse

Performance only, event page (`/`), 3 runs each, local production build on macOS, 28 December 2026.

|                   | Score | First Contentful Paint | Largest Contentful Paint | Total Blocking Time | Layout Shift |
| ----------------- | ----- | ---------------------- | ------------------------ | ------------------- | ------------ |
| Desktop, 1440×900 | 100   | 0.4 s                  | 0.6–0.7 s                | 0 ms                | 0            |
| Mobile, 390×844   | 91    | 1.5–1.7 s              | 3.4 s                    | 0 ms                | 0            |

### Accessibility

- An axe test visits every screen at 1440 and 390 wide and fails on serious or critical violations.
- The canvas map has DOM equivalents: lists of blocks, rows and seats, and a seat grid with arrow-key navigation.
- Dialogs and sheets trap focus and give it back; Esc closes one layer at a time.
- Toasts are announced, seat states differ by shape as well as colour, and reduced motion is respected.

## Built with

Vue 3, TypeScript, Pinia, GSAP, Vitest, Playwright.

Designed with Claude Design, built with Claude Code:

| Model             | Work                                                                                                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Opus 5.5   | Build plan and architecture decisions                                                                                                                                                                     |
| Claude Opus 5.6   | Map rendering and input, venue flow, first part of the event page; v1.2: back layers, selectors, mobile map, touch zoom, bottom sheet, swipe, event timeline                                              |
| Claude Sonnet 5.6 | Engine logic, seat view rendering, app shell and CI, seat panel and compare, summary and confirmation, hardening; v1.2: brand tokens, mobile suggestions and compare, desktop shell and panel, event hero |

## Run it

Needs Node 22.18+ or 24.12+.

```sh
npm install
npm run dev            # development server
npm run test:unit      # unit and logic parity tests
npx playwright install # once, before the browser tests
npm run test:e2e       # end-to-end tests
npm run test:visual    # drawing; the baselines match only in the CI container
```

Commit conventions: [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

Sightline is an independent design concept. It is not affiliated with, endorsed by or connected to Biletix. The event, artist, venue, prices and seats are fictional demo data. Nothing is sold.

## Images

Photos are modified (cropped, recoloured, cut out) and used only in this non-commercial portfolio demo. Rights stay with their owners; if you own one and want it removed, open an issue.

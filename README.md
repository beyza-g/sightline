# Sightline

See the stage before you buy the seat: a concept for choosing concert seats.

[Live demo](https://sightline-five-tawny.vercel.app) (the interface is in Turkish)

![Choosing two seats on the venue map; the view flies in from above and lands at the seat](docs/hero.gif)

> Independent concept, not affiliated with Biletix. The band, the event and the prices are fictional. Nothing is sold.

## The idea

On a ticket site, the price of a seat is easy to find, and its view is not. Sightline puts the two side by side: the stage from that seat, what stands in the way, and what the whole group pays, service fee included.

## Features

- **The view from every seat.** The first choice flies in from above. After that, each move to a seat beside, in front or behind moves the camera there.
- **Groups of 1 to 8 stay together.** A group is placed as one block. If it does not fit, the nearest place that does is offered.
- **Suggestions and Compare.** Best view, balanced and lowest price, on the map and then side by side, with the differences in words.

![Three suggestions beside the map, then the same three places in Compare](docs/compare.gif)

- **Made for a phone too.** The view is a sheet over the map, and a swipe on it goes to the next seat.

<img src="docs/phone.gif" width="300" alt="On a phone: choosing a seat, swiping to the next one, the summary and the demo ticket" />

## Engineering decisions

The reasons and trade-offs are in [docs/decisions.md](docs/decisions.md).

- **The engine is separate from Vue.** Geometry, sight lines, group placement and drawing are plain TypeScript in [src/engine/](src/engine/), with no Vue imports. Its objects stay outside Vue's reactivity, because they are cyclic and compared by identity ([ADR-2](docs/decisions.md#adr-2-the-engine-lives-outside-pinia-markraw)).
- **The view is calculated for all 2,012 seats, with the obstructions of the venue model.** From each seat, lines go to 36 points on the stage and 42 on each side screen, and are checked against the towers, the sound desk and the screens. The share of the stage that a seat sees is part of the venue data.
- **WebGL was measured and dropped.** A 3D seat view looked almost the same in motion and added 155.9 KB of JavaScript (gzip). The venue stays in Canvas 2D ([ADR-16](docs/decisions.md#adr-16-no-3d-renderer-the-venue-stays-in-canvas-2d)).
- **A new deploy does not break an open page.** An old page can ask for files that are gone. The app tries again, then reloads once and keeps the chosen seat. If that fails, a message offers another try ([missingCode.ts](src/missingCode.ts)).

## Testing

- **516 unit tests** (Vitest). They include an exact comparison with the prototype's engine, for every seat and every group size from 1 to 8.
- **297 end-to-end tests** (Playwright), set up for Chromium, Firefox and WebKit. CI runs them in Chromium.
- **Visual regression tests** compare the drawn map, seat views and plans with committed images.
- Every pull request also runs type-check, lint, the JavaScript budget and Lighthouse.

## Performance

The first visit downloads 76.6 KB of JavaScript (gzip). CI fails above 250 KB, or below a Lighthouse performance score of 90.

| Lighthouse, event page | Score | First Contentful Paint | Largest Contentful Paint | Blocking time | Layout shift |
| ---------------------- | ----- | ---------------------- | ------------------------ | ------------- | ------------ |
| Desktop, 1440×900      | 100   | 0.4 s                  | 0.7 s                    | 0 ms          | 0            |
| Mobile, 390×844        | 91    | 1.7 s                  | 3.3 s                    | 0 ms          | 0            |

Three runs each, with the same result, on a local production build on macOS, 2 January 2027.

## Accessibility

- axe checks every screen at 1440 and 390 px wide, and fails on serious or critical violations.
- Sections, rows and seats can be chosen with the keyboard, through DOM controls beside the canvas.
- Seat states differ by shape as well as colour, and with reduced motion the camera jumps instead of flying.

## How AI was used

The design was made with Claude Design and the code was written with Claude Code, using Claude Opus 5.5, Opus 5.6 and Sonnet 5.6. The prototype from the design handoff became the reference that the tests compare the engine with. Decisions are recorded as ADRs.

## Run locally

Needs Node 22.18+ or 24.12+.

```sh
npm install
npm run dev
npm run test:unit
npx playwright install # once, before the browser tests
npm run test:e2e
npm run test:visual    # the images match only in the CI container
```

Commit conventions: [CONTRIBUTING.md](CONTRIBUTING.md).

## Photos

The photos are modified (cropped, recoloured, cut out) and used only in this non-commercial demo. Rights stay with their owners. To have one removed, open an issue.

/**
 * Yamaç Açıkhava venue engine.
 *
 *   venue-geometry.json -> camera -> picture
 *
 * Every view is computed from the geometry file. No view is framed by hand, and no result is stored.
 *
 * USAGE
 *   import { createVenueEngine } from './engine.js';
 *   const geometry = await (await fetch('./venue-geometry.json')).json();
 *   const engine = createVenueEngine(geometry);      // logic works at once, also in Node
 *   engine.loadImages({ heads, near, stage, haze, desk, hill });   // URLs; canvases draw when all six settle
 *   const view = new engine.SeatView(canvas);  view.go(group, 480);
 *   const map  = new engine.MapView(canvas, { section, pick, fail, soldOut });  map.set({ groupSize: 3 });
 *
 * COORDINATES (metres): origin = centre of the stage front edge, +x = right as the audience faces the stage,
 * +y = away from the stage, +z = up.
 *
 * CONTENTS
 *   1. Helpers and data        5. Moving and comparing      9. SeatView (the view preview)
 *   2. Images                  6. Demo crowd               10. renderView (camera and layers)
 *   3. Line of sight, rating   7. Drawn figures            11. drawPlan (inset with the sight cone)
 *   4. Groups                  8. Side-screen picture      12. MapView (the venue map)
 *
 * @typedef {Object} Seat   One entry of geometry.seats, plus the links added below:
 *   sectionRef, rowRef, rowIndex, index (position in the row, from 0), z (= elevation).
 *   While a MapView draws, it also stores screenX, screenY and pixelsPerMetre on each seat.
 * @typedef {Object} Group  N adjacent seats in one row, or N people standing (pit: true).
 *   { section, row, rowIndex, seats, startIndex, size, x, y, z, eye, visibleShare, total, accessible, key }
 */

// Where each cut-out person sits in the sprite sheet (crowd-heads.webp), in pixels.
// headX/headY = top of the head inside the cell; ppm = sprite pixels per metre. The last one has raised arms.
const CROWD_SPRITES = [
  { x: 0, y: 0, w: 304, h: 257, headX: 159.3, headY: 16.5, ppm: 504.0 },
  { x: 306, y: 0, w: 283, h: 243, headX: 134.1, headY: 16.5, ppm: 525.0 },
  { x: 591, y: 0, w: 295, h: 303, headX: 140.0, headY: 20.0, ppm: 560 },
  { x: 0, y: 305, w: 426, h: 406, headX: 242.8, headY: 18.8, ppm: 512.0 },
  { x: 428, y: 305, w: 280, h: 290, headX: 125.0, headY: 20.0, ppm: 520 },
  { x: 710, y: 305, w: 262, h: 178, headX: 136.2, headY: 21.8, ppm: 390.0 },
  { x: 0, y: 713, w: 290, h: 322, headX: 163.0, headY: 20.0, ppm: 560 },
  { x: 292, y: 713, w: 289, h: 284, headX: 135.6, headY: 19.1, ppm: 544.0 },
  { x: 0, y: 1037, w: 478, h: 519, headX: 235.3, headY: 180.2, ppm: 494.0 },
];

export function createVenueEngine(geometry) {
  // ============================================================ 1. Helpers and data
  const AMBER = "#FFB224"; // the selected group, everywhere
  const WHITE = "rgba(255,255,255,"; // completed with an alpha value where it is used
  const DEG = 57.3; // degrees per radian, rounded as in the prototype; keep it, or results shift slightly

  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const prefersReducedMotion = () => {
    try {
      return matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  };
  const formatPrice = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".") + " ₺"; // 1450 -> "1.450 ₺"

  // Seeded random numbers: the crowd and the trees come out the same on every load.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Work on a copy, so the caller's geometry object stays as it was.
  geometry = JSON.parse(JSON.stringify(geometry));
  const { desk, pit } = geometry;
  const categoriesById = Object.fromEntries(geometry.categories.map((c) => [c.id, c]));
  const allSeats = geometry.seats;
  const sectionsById = {};

  // Link the flat seat list to its sections and rows.
  for (const section of geometry.sections) {
    sectionsById[section.id] = section;
    section.categoryInfo = categoriesById[section.category];
    section.rows.forEach((row) => {
      row.z = row.elevation;
      row.seats = [];
    });
  }
  for (const seat of allSeats) {
    const section = sectionsById[seat.section];
    const rowIndex = section.rows.findIndex((r) => r.row === seat.row);
    seat.sectionRef = section;
    seat.rowRef = section.rows[rowIndex];
    seat.rowIndex = rowIndex;
    seat.index = seat.rowRef.seats.length;
    seat.z = seat.elevation;
    seat.rowRef.seats.push(seat);
  }

  // Bounding box of each section, with a 0.6 m margin. The map camera frames this box.
  for (const section of geometry.sections) {
    const seats = section.rows.flatMap((r) => r.seats);
    const xs = seats.map((s) => s.x);
    const ys = seats.map((s) => s.y);
    section.bounds = {
      x0: Math.min(...xs) - 0.6,
      x1: Math.max(...xs) + 0.6,
      y0: Math.min(...ys) - 0.6,
      y1: Math.max(...ys) + 0.6,
      z: seats.reduce((sum, s) => sum + s.z, 0) / seats.length,
    };
  }
  const PIT_BOUNDS = { x0: -14, x1: 14, y0: -1, y1: 14.5, z: 0 };

  // ============================================================ 2. Images
  const IMAGE_KEYS = ["heads", "stage", "haze", "desk", "hill", "near"];
  const images = {};
  let imagesPending = IMAGE_KEYS.length;
  let loadStarted = false;
  let readyCallbacks = [];
  let headMips = []; // the crowd sheet at 1, 1/2, 1/4 ... size, so far heads stay smooth

  const whenReady = (callback) => (imagesPending <= 0 ? callback() : readyCallbacks.push(callback));

  // A failed image also counts as settled: its layer is skipped and the rest still draws.
  function imageSettled() {
    imagesPending--;
    if (imagesPending === 0) {
      makeHeadMips();
      screenFeed = drawScreenFeed();
      readyCallbacks.splice(0).forEach((callback) => callback());
    }
  }

  /** @param urls {{heads, near, stage, haze, desk, hill}} image URLs; only the first call loads. */
  function loadImages(urls) {
    if (loadStarted) return;
    loadStarted = true;
    IMAGE_KEYS.forEach((key) => {
      const image = new Image();
      image.onload = () => {
        images[key] = image;
        imageSettled();
      };
      image.onerror = imageSettled;
      image.src = urls[key];
    });
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function makeHeadMips() {
    if (!images.heads) return;
    let { width, height } = images.heads;
    let source = images.heads;
    headMips = [source];
    for (let i = 0; i < 5; i++) {
      width >>= 1;
      height >>= 1;
      const canvas = makeCanvas(width, height);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, width, height);
      headMips.push(canvas);
      source = canvas;
    }
  }

  // ============================================================ 3. Line of sight and rating
  // Everything that can stand between an eye and the stage, as boxes with [min, max] per axis.
  const blockers = [
    ...geometry.towers.map((t) => ({ x: t.x, y: t.y, z: t.z, name: "tower" })),
    { x: desk.x, y: desk.y, z: desk.console, name: "desk" },
    { x: desk.x, y: desk.y, z: desk.crew, name: "desk" },
    { x: desk.x, y: desk.y, z: desk.canopy, name: "desk" },
    ...geometry.screens.map((s) => ({ x: s.x, y: [s.y - 0.15, s.y + 0.15], z: s.z, name: "screen-" + s.id })),
  ];

  /** Does the straight line from -> to pass through the box? (slab test on each axis) */
  function segmentHitsBox(from, to, box) {
    let enter = 0;
    let exit = 0.999;
    for (const [start, end, range] of [
      [from[0], to[0], box.x],
      [from[1], to[1], box.y],
      [from[2], to[2], box.z],
    ]) {
      const delta = end - start;
      if (Math.abs(delta) < 1e-6) {
        if (start < range[0] || start > range[1]) return false;
        continue;
      }
      let t0 = (range[0] - start) / delta;
      let t1 = (range[1] - start) / delta;
      if (t0 > t1) [t0, t1] = [t1, t0];
      enter = Math.max(enter, t0);
      exit = Math.min(exit, t1);
      if (enter > exit) return false;
    }
    return true;
  }

  /**
   * What an eye position sees.
   * stageShare: percent of 36 points on the stage that are free (6 across x 3 heights x 2 depths).
   * mainBlocker: what hides most of the hidden points. screens.left/right: percent of each side screen that is free.
   */
  function lineOfSight(eye) {
    const hiddenBy = {};
    let points = 0;
    let free = 0;
    for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) {
      for (const z of [1.7, 2.6, 3.4]) {
        for (const y of [-2.5, -6]) {
          points++;
          const blocker = blockers.find((box) => segmentHitsBox(eye, [x, y, z], box));
          if (blocker) hiddenBy[blocker.name] = (hiddenBy[blocker.name] || 0) + 1;
          else free++;
        }
      }
    }
    const mainBlocker = Object.keys(hiddenBy).sort((a, b) => hiddenBy[b] - hiddenBy[a])[0] || null;

    const screens = {};
    for (const screen of geometry.screens) {
      // Behind the screen, or at more than 76 degrees to it: the picture cannot be read.
      const centreX = (screen.x[0] + screen.x[1]) / 2;
      const angle = Math.abs(Math.atan2(centreX - eye[0], eye[1] - screen.y)) * DEG;
      if (eye[1] <= screen.y + 0.6 || angle > 76) {
        screens[screen.id] = 0;
        continue;
      }
      let visible = 0;
      let samples = 0;
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 6; j++) {
          samples++;
          const target = [
            lerp(screen.x[0], screen.x[1], (i + 0.5) / 7),
            screen.y,
            lerp(screen.z[0], screen.z[1], (j + 0.5) / 6),
          ];
          const blocked = blockers.some(
            (box) => box.name !== "screen-" + screen.id && segmentHitsBox(eye, target, box),
          );
          if (!blocked) visible++;
        }
      }
      screens[screen.id] = Math.round((visible / samples) * 100);
    }
    return { mainBlocker, screens, stageShare: Math.round((free / points) * 100) };
  }

  const viewCache = {};

  /**
   * The view in words. Takes a group, or any { x, y, eye, visibleShare }.
   * Seats use the visibleShare from the geometry file; the standing area has none, so it is computed.
   * Returns three chips (distance, angle, sight), a rating, and the score that the suggestions sort by.
   */
  function describeView(place) {
    const cacheKey = [place.x, place.y, place.eye].map((v) => v.toFixed(2)).join();
    if (viewCache[cacheKey]) return viewCache[cacheKey];

    // Measured to a point 2.5 m behind the stage edge, where the singer stands.
    const distance = Math.hypot(place.x, place.y + 2.5);
    const azimuth = Math.atan2(place.x, place.y + 2.5) * DEG; // 0 = straight on, + = right side
    const angle = Math.abs(azimuth);
    const sight = lineOfSight([place.x, place.y, place.eye]);
    const visibleShare = place.visibleShare == null ? sight.stageShare : place.visibleShare;
    const right = azimuth > 0;

    // Chip 1: distance
    const distanceText =
      distance < 13
        ? "Sahnenin dibinde"
        : distance < 24
          ? "Sahneye yakın"
          : distance < 32
            ? "Orta mesafe"
            : "Uzaktan, geniş açı";

    // Chip 2: angle
    let angleText;
    if (angle < 11) angleText = "Tam karşıdan";
    else if (angle < 33) angleText = right ? "Hafif sağdan" : "Hafif soldan";
    else if (angle < 62) angleText = right ? "Sağ çaprazdan" : "Sol çaprazdan";
    else angleText = right ? "Tam sağ yandan" : "Tam sol yandan";

    // Chip 3: what is in the way, otherwise how much of the side screens can be seen
    const { left: leftScreen, right: rightScreen } = sight.screens;
    const blocked = visibleShare < 98;
    let sightText;
    if (blocked) {
      if (sight.mainBlocker === "desk") sightText = "Ses masası önünde";
      else if (sight.mainBlocker === "tower") sightText = "Kule sahneyi kesiyor";
      else if (sight.mainBlocker && sight.mainBlocker.startsWith("screen")) sightText = "Ekran sahneyi kapatıyor";
      else sightText = "Sahne kısmen kapalı";
    } else if (leftScreen >= 92 && rightScreen >= 92) sightText = "Ekranlar net";
    else if (!leftScreen && !rightScreen) sightText = "Ekranlar görünmüyor";
    else if (leftScreen < 92 && rightScreen < 92)
      sightText = !leftScreen ? "Yalnız sağ ekran" : !rightScreen ? "Yalnız sol ekran" : "Ekranlar kısmen";
    else if (leftScreen < 92) sightText = leftScreen < 8 ? "Sol ekran görünmüyor" : "Sol ekran kısmen";
    else sightText = rightScreen < 8 ? "Sağ ekran görünmüyor" : "Sağ ekran kısmen";

    // Rating
    let rating = "İyi";
    if (visibleShare < 95 || angle > 78) rating = "Kısıtlı";
    else if (angle < 30 && distance < 33 && visibleShare >= 98) rating = "Mükemmel";

    // Score, used only to rank the suggestions: near, central, unblocked, both screens, a little height.
    const score =
      1 -
      clamp((distance - 15) / 30, 0, 1) * 0.55 -
      Math.pow(clamp(angle / 85, 0, 1), 1.4) * 0.5 -
      ((100 - visibleShare) / 100) * 1.6 -
      (Math.min(leftScreen, rightScreen) < 90 ? 0.05 : 0) +
      clamp((place.eye - 1.7) / 3, 0, 1) * 0.08;

    return (viewCache[cacheKey] = {
      distance,
      azimuth,
      visibleShare,
      chips: [
        { key: "distance", text: distanceText },
        { key: "angle", text: angleText },
        { key: "sight", text: sightText, warn: blocked },
      ],
      rating,
      score,
      blockedBy: blocked ? sight.mainBlocker : null,
      screens: sight.screens,
    });
  }

  // ============================================================ 4. Groups: N adjacent seats in one row
  // Accessible seats are offered only when the person clicks one of them (allowAccessible).
  const isBookable = (seat, allowAccessible) =>
    seat.state === "available" || seat.state === "restricted" || (allowAccessible && seat.state === "accessible");

  /** @returns {Group} */
  function makeGroup(seats) {
    // The camera sits at the middle of the group: on the middle seat, or between the two middle seats.
    const middleA = seats[(seats.length - 1) >> 1];
    const middleB = seats[seats.length >> 1];
    return {
      section: middleA.sectionRef,
      row: middleA.rowRef,
      rowIndex: middleA.rowIndex,
      seats,
      startIndex: seats[0].index,
      size: seats.length,
      x: (middleA.x + middleB.x) / 2,
      y: (middleA.y + middleB.y) / 2,
      z: middleA.z,
      eye: middleA.eye,
      visibleShare: Math.min(...seats.map((s) => s.visibleShare)), // the worst seat decides
      total: seats.reduce((sum, s) => sum + s.price, 0), // a group can mix full and restricted prices
      accessible: seats.some((s) => s.state === "accessible"),
      key: seats[0].id + "x" + seats.length,
    };
  }

  /** The group that starts at startIndex in a row, or null when one of its seats is not free. */
  function groupAt(section, rowIndex, startIndex, size, allowAccessible) {
    const rowSeats = section.rows[rowIndex].seats;
    if (startIndex < 0 || startIndex + size > rowSeats.length) return null;
    const seats = rowSeats.slice(startIndex, startIndex + size);
    return seats.every((s) => isBookable(s, allowAccessible)) ? makeGroup(seats) : null;
  }

  /** GROUP FIT: the group that contains this seat and is centred on it as closely as possible, or null. */
  function fitGroup(seat, size) {
    const allowAccessible = seat.state === "accessible";
    if (!isBookable(seat, allowAccessible)) return null;
    let best = null;
    let bestOffset = 99;
    for (let start = seat.index - size + 1; start <= seat.index; start++) {
      const group = groupAt(seat.sectionRef, seat.rowIndex, start, size, allowAccessible);
      if (!group) continue;
      const offset = Math.abs(start + (size - 1) / 2 - seat.index);
      if (offset < bestOffset - 0.01) {
        bestOffset = offset;
        best = group;
      }
    }
    return best;
  }

  /** Every possible group of this size in the venue, without accessible seats and sold-out sections. */
  const groupCache = {};
  function allGroups(size) {
    if (groupCache[size]) return groupCache[size];
    const groups = [];
    for (const section of geometry.sections) {
      if (section.soldOut) continue;
      section.rows.forEach((row, rowIndex) => {
        for (let start = 0; start + size <= row.seats.length; start++) {
          const group = groupAt(section, rowIndex, start, size, false);
          if (group) groups.push(group);
        }
      });
    }
    return (groupCache[size] = groups);
  }

  /** NEAREST FIT: the closest group on the floor plan. With a section, looks there first, then everywhere. */
  function nearestGroup(point, size, section) {
    let best = null;
    let bestDistance = 1e9;
    for (const group of allGroups(size)) {
      if (section && group.section !== section) continue;
      const d = Math.hypot(group.x - point.x, group.y - point.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = group;
      }
    }
    return best || (section ? nearestGroup(point, size) : null);
  }

  /** The standing area has no seat numbers: a group is N people at one point. */
  const standingGroup = (size, x, y) => ({
    pit: true,
    section: { id: "P", name: pit.name, categoryInfo: categoriesById.P, price: pit.price },
    size,
    x,
    y,
    z: 0,
    eye: pit.eye,
    visibleShare: null,
    total: size * pit.price,
    key: "P" + x.toFixed(1) + "," + y.toFixed(1) + "x" + size,
    seats: [],
  });

  /** "Bana öner": best view, balanced, best price. */
  function recommend(size) {
    const options = allGroups(size).map((group) => ({ group, view: describeView(group) }));
    if (!options.length) return [];
    const highest = (list, value) => list.reduce((a, b) => (value(b) > value(a) ? b : a));

    const best = highest(options, (o) => o.view.score);
    // Balanced: cheaper than the best one and not restricted. 9.000 ₺ per person weighs as much as 1 point of score.
    const cheaper = options.filter((o) => o.group.total < best.group.total && o.view.rating !== "Kısıtlı");
    const balanced = cheaper.length ? highest(cheaper, (o) => o.view.score - o.group.total / size / 9000) : null;
    // Best price: the best view among the groups with the lowest total.
    const lowest = Math.min(...options.map((o) => o.group.total));
    const cheapest = highest(
      options.filter((o) => o.group.total === lowest),
      (o) => o.view.score,
    );

    return [
      ["En iyi görüş", best],
      ["Dengeli", balanced],
      ["En uygun fiyat", cheapest],
    ]
      .filter(([, option]) => option)
      .map(([title, option]) => ({ title, group: option.group }));
  }

  // ============================================================ 5. Moving and comparing
  // In the prototype these rules (except the two step functions) sit in the screen component, not in the engine file.

  /** Next free group in the same row. direction: -1 = left on screen, 1 = right. */
  function stepSideways(group, direction) {
    // Seat numbers in "Sağ Yan" run the other way when you face the stage.
    const step = group.section.id === "R" ? -direction : direction;
    const count = group.row.seats.length;
    for (let start = group.startIndex + step; start >= 0 && start + group.size <= count; start += step) {
      const next = groupAt(group.section, group.rowIndex, start, group.size, group.accessible);
      if (next) return next;
    }
    return null;
  }

  /** Same relative place in the next row that has room, at most 5 seats off. direction: -1 = forward, 1 = back. */
  function stepRow(group, direction) {
    const { rows } = group.section;
    const relative = (group.startIndex + (group.size - 1) / 2) / (group.row.seats.length - 1);
    for (let r = group.rowIndex + direction; r >= 0 && r < rows.length; r += direction) {
      const count = rows[r].seats.length;
      const target = relative * (count - 1) - (group.size - 1) / 2;
      let best = null;
      let bestOffset = 5.5;
      for (let start = 0; start + group.size <= count; start++) {
        const next = groupAt(group.section, r, start, group.size, group.accessible);
        if (next && Math.abs(start - target) < bestOffset) {
          bestOffset = Math.abs(start - target);
          best = next;
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** The four step buttons and the arrow keys. direction: 'left' | 'right' | 'forward' | 'back'. null = disabled. */
  function moveGroup(group, direction) {
    if (group.pit) {
      const [dx, dy] = { left: [-1.4, 0], right: [1.4, 0], forward: [0, -1.4], back: [0, 1.4] }[direction];
      const x = group.x + dx;
      const y = group.y + dy;
      const outside = y < 1.5 || Math.hypot(x, y) > 13.3;
      const inDesk = Math.abs(x) < 3.1 && y > 10.3;
      return outside || inDesk ? null : standingGroup(group.size, x, y);
    }
    if (direction === "left") return stepSideways(group, -1);
    if (direction === "right") return stepSideways(group, 1);
    return stepRow(group, direction === "forward" ? -1 : 1);
  }

  /** "D Blok, sıra 7, koltuk 3–5" */
  function placeLabel(group) {
    if (group.pit) return pit.name;
    const first = group.seats[0].number;
    const last = group.seats[group.size - 1].number;
    return (
      group.section.name + ", sıra " + group.row.row + ", koltuk " + (group.size > 1 ? first + "–" + last : first)
    );
  }

  /** The three columns of the comparison: the current group (if any) and the suggestions most different from it. */
  function compareList(current, size) {
    let others = recommend(size)
      .map((r) => r.group)
      .filter((g, i, list) => (!current || g.key !== current.key) && list.findIndex((o) => o.key === g.key) === i);
    if (current && others.length > 2) {
      const a = describeView(current);
      const difference = (group) => {
        const b = describeView(group);
        return (
          Math.abs(b.azimuth - a.azimuth) / 20 +
          Math.abs(b.distance - a.distance) / 8 +
          Math.abs(group.total - current.total) / current.total
        );
      };
      const mostAlike = others.reduce((x, y) => (difference(y) < difference(x) ? y : x));
      others = others.filter((g) => g !== mostAlike);
    }
    return (current ? [current] : []).concat(others).slice(0, 3);
  }

  /** What makes `other` different from `base`, in words: more than 2.5 m, more than 9 degrees, any price gap. */
  function compareDifferences(base, other) {
    const a = describeView(base);
    const b = describeView(other);
    const words = [];
    if (a.distance - b.distance > 2.5) words.push("daha yakın");
    if (b.distance - a.distance > 2.5) words.push("daha uzak");
    const angle = Math.abs(b.azimuth) - Math.abs(a.azimuth);
    if (angle > 9) words.push("daha açılı");
    if (angle < -9) words.push("daha karşıdan");
    const saving = base.total - other.total;
    if (saving) words.push(formatPrice(Math.abs(saving)) + (saving > 0 ? " daha uygun" : " daha pahalı"));
    return words;
  }

  /** Prices already include the service fee; the summary only shows how the total splits. */
  function priceBreakdown(group) {
    const serviceFee = Math.round(group.total * geometry.pricing.serviceFeeShare);
    return { tickets: group.total - serviceFee, serviceFee, total: group.total };
  }

  /** Event page scroll scene: progress 0 (top row) to 1 (standing area) -> a place for SeatView.go(). */
  function journeyCamera(progress) {
    const y = 35 - 29.5 * progress;
    const eye =
      y > 28 ? 9.85 - (35 - y) * 0.5 : y > 18 ? 6.35 - (28 - y) * 0.46 : Math.max(1.66, 1.75 - (18 - y) * 0.02);
    return { x: 3 + 3.6 * Math.sin(progress * 3.1), y, eye, visibleShare: 100, nearLimit: 2.4 };
  }

  // ============================================================ 6. Demo crowd
  // Order matters: pit, seats, then trees all draw from the same seeded sequence.
  const pitCrowd = [];
  const SPACING = 0.6;
  for (let gridY = 1.3; gridY < 14; gridY += SPACING) {
    for (let gridX = -14; gridX < 14; gridX += SPACING) {
      const x = gridX + random() * 0.42;
      const y = gridY + random() * 0.42;
      const outside = Math.hypot(x, y) > 13.6 || Math.abs(Math.atan2(x, y)) > 1.33;
      const inDesk = x > -3 && x < 3 && y > 10.5 && y < 13.9;
      if (outside || inDesk) continue;
      pitCrowd.push({
        x,
        y,
        z: 1.63 + random() * 0.2, // top of the head
        sprite: random() < 0.13 ? 8 : Math.floor(random() * 8), // 13 % have raised arms
        flip: random() < 0.5,
        order: random(),
      });
    }
  }
  pitCrowd.sort((a, b) => a.order - b.order);
  pitCrowd.length = Math.min(pitCrowd.length, pit.capacity);

  // On the night every seat is taken, so the preview fills them all, whatever their booking state.
  const crowd = pitCrowd.concat(
    allSeats.map((s) => ({
      x: s.x,
      y: s.y,
      z: s.z + 1.27 + random() * 0.07,
      sprite: Math.floor(random() * 8),
      flip: random() < 0.5,
      seated: true,
    })),
  );

  // ============================================================ 7. Drawn figures
  // Band members are drawn, not photographed: the stage photo has no performers on it.
  // kind: 'sing' | 'gtr' | 'bass' | 'drum'. Coordinates are fractions of the body height, y up, feet at 0.
  function drawFigureSprite(kind, height) {
    const canvas = makeCanvas(height * 1.1, height * 1.12);
    const ctx = canvas.getContext("2d");
    // Painted twice: a glowing pale outline first, then the dark body slightly smaller on top.
    const paint = (col, grow) => {
      ctx.save();
      ctx.translate(height * 0.5, height * 1.06);
      ctx.scale(height, -height);
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const L = (w, ...p) => {
        ctx.lineWidth = w + grow;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) {
          ctx.lineTo(p[i], p[i + 1]);
        }
        ctx.stroke();
      };
      const E = (a, b, rx, ry, r) => {
        ctx.beginPath();
        ctx.ellipse(a, b, rx + grow / 2, ry + grow / 2, r || 0, 0, 7);
        ctx.fill();
      };
      const T = (...p) => {
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) {
          ctx.lineTo(p[i], p[i + 1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 0.02 + grow;
        ctx.stroke();
      };
      if (kind === "drum") {
        E(0, 0.8, 0.055, 0.07);
        T(-0.1, 0.68, 0.1, 0.68, 0.08, 0.4, -0.08, 0.4);
        L(0.05, -0.1, 0.66, -0.24, 0.55, -0.14, 0.72);
        L(0.05, 0.1, 0.66, 0.26, 0.58, 0.2, 0.8);
        E(0, 0.22, 0.19, 0.19);
        E(-0.3, 0.36, 0.12, 0.08);
        E(0.3, 0.36, 0.12, 0.08);
        L(0.012, -0.42, 0.0, -0.42, 0.62);
        L(0.012, 0.42, 0.0, 0.42, 0.66);
        E(-0.42, 0.62, 0.13, 0.012, 0.15);
        E(0.42, 0.66, 0.13, 0.012, -0.15);
      } else {
        E(0.0, 0.925, 0.052, 0.068);
        L(0.05, 0, 0.87, 0, 0.82);
        T(-0.105, 0.81, 0.105, 0.81, 0.08, 0.5, -0.08, 0.5);
        if (kind === "sing") {
          E(0.0, 0.94, 0.066, 0.07);
          L(0.075, -0.045, 0.5, -0.085, 0.26, -0.1, 0.03);
          L(0.075, 0.045, 0.5, 0.1, 0.27, 0.13, 0.03);
          L(0.055, -0.12, 0.03, -0.09, 0.03);
          L(0.055, 0.13, 0.03, 0.17, 0.03);
          L(0.05, -0.1, 0.79, -0.19, 0.68, -0.06, 0.82);
          L(0.018, -0.06, 0.82, -0.035, 0.885);
          L(0.05, 0.1, 0.79, 0.24, 0.86, 0.31, 1.0);
        } else {
          const m = kind === "bass" ? -1 : 1;
          L(0.075, -0.045, 0.5, -0.1, 0.25, -0.12, 0.03);
          L(0.075, 0.045, 0.5, 0.09, 0.25, 0.12, 0.03);
          L(0.05, -0.1 * m, 0.78, -0.2 * m, 0.62, -0.04 * m, 0.56);
          L(0.05, 0.1 * m, 0.78, 0.22 * m, 0.68, 0.24 * m, 0.7);
          E(-0.05 * m, 0.56, 0.12, 0.085, 0.25 * m);
          L(0.028, 0, 0.58, 0.33 * m, 0.75);
        }
      }
      ctx.restore();
    };
    ctx.save();
    ctx.shadowColor = "#bfe0ff";
    ctx.shadowBlur = height * 0.03;
    paint("#d6ecff", 0.008);
    ctx.restore();
    paint("#050a1a", -0.004);
    return canvas;
  }
  // Drawn once and reused in every view.
  let figureCache = null;
  let screenFeed = null;
  function bandFigures() {
    return (
      figureCache ||
      (figureCache = {
        sing: drawFigureSprite("sing", 420),
        gtr: drawFigureSprite("gtr", 300),
        bass: drawFigureSprite("bass", 300),
        drum: drawFigureSprite("drum", 300),
      })
    );
  }
  // ============================================================ 8. Side-screen picture
  // The "live feed" on both side screens: a drawn singer in profile on a blue glow, with faint LED lines.
  function drawScreenFeed() {
    const canvas = makeCanvas(620, 660);
    const ctx = canvas.getContext("2d");
    const glow = ctx.createRadialGradient(360, 210, 20, 320, 300, 520);
    glow.addColorStop(0, "#f2f9ff");
    glow.addColorStop(0.3, "#8fc0ff");
    glow.addColorStop(0.65, "#1f5cf0");
    glow.addColorStop(1, "#06195c");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 620, 660);
    if (images.haze) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.drawImage(images.haze, 0, 0, 620, 660);
      ctx.globalCompositeOperation = "source-over";
    }
    const singer = () => {
      ctx.beginPath();
      ctx.moveTo(40, 660);
      ctx.bezierCurveTo(60, 520, 140, 452, 232, 424);
      ctx.bezierCurveTo(254, 414, 256, 384, 248, 352);
      ctx.bezierCurveTo(196, 312, 186, 214, 230, 162);
      ctx.bezierCurveTo(268, 112, 350, 104, 390, 148);
      ctx.bezierCurveTo(406, 168, 411, 196, 406, 216);
      ctx.lineTo(426, 258);
      ctx.bezierCurveTo(428, 268, 414, 273, 406, 275);
      ctx.lineTo(410, 288);
      ctx.lineTo(399, 296);
      ctx.lineTo(406, 310);
      ctx.bezierCurveTo(410, 331, 399, 353, 372, 357);
      ctx.bezierCurveTo(352, 360, 345, 368, 345, 386);
      ctx.bezierCurveTo(350, 420, 404, 438, 452, 470);
      ctx.bezierCurveTo(508, 506, 524, 585, 532, 660);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(442, 300, 24, 21, 0.5, 0, 7);
      ctx.fill();
      ctx.lineCap = "round";
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(452, 308);
      ctx.lineTo(506, 356);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(486, 346, 36, 31, 0.7, 0, 7);
      ctx.fill();
      ctx.lineWidth = 62;
      ctx.beginPath();
      ctx.moveTo(496, 366);
      ctx.quadraticCurveTo(560, 500, 520, 640);
      ctx.stroke();
    };
    ctx.save();
    ctx.shadowColor = "#e9f5ff";
    ctx.shadowBlur = 30;
    ctx.fillStyle = "#cfe6ff";
    ctx.strokeStyle = "#cfe6ff";
    singer();
    ctx.restore();
    ctx.save();
    ctx.translate(-5, 5);
    ctx.shadowColor = "#071548";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#040b26";
    ctx.strokeStyle = "#040b26";
    singer();
    ctx.restore();
    ctx.fillStyle = "rgba(2,8,30,.14)";
    for (let i = 0; i < 660; i += 4) {
      ctx.fillRect(0, i, 620, 1);
    }
    for (let i = 62; i < 620; i += 62) {
      ctx.fillRect(i, 0, 1, 660);
    }
    return canvas;
  }

  // ============================================================ 9. SeatView: the view preview
  // Owns one canvas and one camera. go() moves the camera; every frame is a full redraw of the scene,
  // so the picture between two seats is also a true view, not a cross-fade.
  // options.thumb lowers the resolution for the suggestion cards.
  class SeatView {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.options = options || {};
      this.cam = null;
      this.lineOpacity = 0;
      this.showLines = false;
      this.raf = 0;
      this.dead = false;
      whenReady(() => this.redraw());
    }
    // Match the canvas pixels to its box, at most 1.6 pixels per CSS pixel (the scene is heavy to draw).
    size() {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (!w || !h) {
        return false;
      }
      const k = Math.min(window.devicePixelRatio || 1, this.options.thumb ? 1.5 : 1.6);
      const W = Math.round(w * k);
      const H = Math.round(h * k);
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
      }
      return true;
    }
    // Move to a group or a point. duration 0 = jump. The prototype uses 480 ms inside a section, 700 ms across sections.
    // Reduced motion always jumps.
    go(place, duration) {
      const target = {
        x: place.x,
        y: place.y,
        eye: place.eye,
        nearLimit: place.nearLimit,
      };
      this.blockedBy = describeView(place).blockedBy;
      cancelAnimationFrame(this.raf);
      const from = this.cam && {
        ...this.cam,
      };
      if (!from || !duration || prefersReducedMotion()) {
        this.cam = target;
        this.lineOpacity = this.showLines ? 1 : 0;
        this.redraw();
        return;
      }
      const startTime = performance.now();
      const frame = (now) => {
        if (this.dead) {
          return;
        }
        const u = clamp((now - startTime) / duration, 0, 1);
        const k = easeInOutCubic(u);
        this.cam = {
          x: lerp(from.x, target.x, k),
          y: lerp(from.y, target.y, k),
          eye: lerp(from.eye, target.eye, k),
        };
        const after = now - startTime - duration;
        // The outline drawing fades in while moving, stays 420 ms after arrival, then fades out in 420 ms.
        // This helps the eye follow what moved. With "Çizim" on it simply stays.
        this.lineOpacity = this.showLines ? 1 : u < 1 ? Math.min(1, u * 5) : clamp(1 - (after - 420) / 420, 0, 1);
        this.draw();
        if (u < 1 || (!this.showLines && after < 860)) {
          this.raf = requestAnimationFrame(frame);
        }
      };
      this.raf = requestAnimationFrame(frame);
    }
    // The "Çizim" switch.
    setShowLines(v) {
      this.showLines = v;
      this.lineOpacity = v ? 1 : 0;
      this.redraw();
    }
    redraw() {
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(() => this.draw());
    }
    draw() {
      if (this.dead || !this.cam || imagesPending > 0 || !this.size()) {
        return;
      }
      renderView(this.ctx, this.canvas.width, this.canvas.height, this.cam, this.lineOpacity, this.blockedBy);
    }
    destroy() {
      this.dead = true;
      cancelAnimationFrame(this.raf);
    }
  }
  // ============================================================ 10. renderView: camera and layers
  // Draws one frame, from back to front:
  //    1  sky, hills (photo), blue glow behind the stage
  //    2  dark mass of the terraces, heads further away than the stage
  //    3  stage box: LED wall (photo), ceiling (photo), floor, hanging lights (photo)
  //    4  light beams, haze (photo), band, monitors, stage front, second haze
  //    5  sorted by depth together with the heads (photo cut-outs): roof beam (photo), towers,
  //       side screens, sound desk (screens from a photo)
  //    6  distance haze and vignette
  //    7  the outline drawing, through the same camera
  function renderView(ctx, width, height, cam, lineOpacity, blockedBy) {
    // --- Camera ---
    // It always looks at the singer. It turns left and right but never tilts, so vertical lines stay vertical.
    // The horizon moves instead: a higher eye sees the stage lower in the frame.
    const aimX = 0;
    const aimY = -2.5;
    const aimDistance = Math.hypot(aimX - cam.x, aimY - cam.y);
    const forwardX = (aimX - cam.x) / aimDistance;
    const forwardY = (aimY - cam.y) / aimDistance;
    const rightX = -forwardY;
    const rightY = forwardX;
    // Fixed lens: a far seat shows a small stage, as it would in life. Slightly wider on narrow boxes.
    const focal = height * 1.13 * (width / height < 1.25 ? 0.86 : 1);
    const horizonY = height * 0.41 + (focal * (4.3 - cam.eye)) / aimDistance;
    // Nothing closer than 0.35 m is drawn.
    const NEAR = 0.35;
    // World point -> [right, forward, up] in metres from the eye.
    const toCamera = (p) => {
      const a = p[0] - cam.x;
      const b = p[1] - cam.y;
      return [a * rightX + b * rightY, a * forwardX + b * forwardY, p[2] - cam.eye];
    };
    // Camera point -> canvas pixels.
    const toScreen = (v) => [width / 2 + (focal * v[0]) / v[1], horizonY - (focal * v[2]) / v[1]];
    const project = (p) => toScreen(toCamera(p));
    // Cut a polygon where it passes behind the eye.
    const clipNear = (a) => {
      const o = [];
      for (let i = 0; i < a.length; i++) {
        const p = a[i];
        const q = a[(i + 1) % a.length];
        const pi = p[1] > NEAR;
        const qi = q[1] > NEAR;
        if (pi) {
          o.push(p);
        }
        if (pi !== qi) {
          const t = (NEAR - p[1]) / (q[1] - p[1]);
          o.push([lerp(p[0], q[0], t), NEAR, lerp(p[2], q[2], t)]);
        }
      }
      return o;
    };
    const tracePath = (pts) => {
      const c = clipNear(pts.map(toCamera));
      if (c.length < 3) {
        return false;
      }
      ctx.beginPath();
      c.forEach((v, i) => {
        const s = toScreen(v);
        if (i) {
          ctx.lineTo(s[0], s[1]);
        } else {
          ctx.moveTo(s[0], s[1]);
        }
      });
      ctx.closePath();
      return true;
    };
    const fillPoly = (pts, fill) => {
      if (tracePath(pts)) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
    };
    // Draw one triangle of an image onto one triangle of the canvas. Grown by 1.1 px to hide the seams.
    const drawTriangle = (im, s0, s1, s2, d0, d1, d2) => {
      const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
      if (!den) {
        return;
      }
      const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
      const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
      const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
      const e = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
      const mx = (d0[0] + d1[0] + d2[0]) / 3;
      const my = (d0[1] + d1[1] + d2[1]) / 3;
      const g = (p) => {
        const dx = p[0] - mx;
        const dy = p[1] - my;
        const l = Math.hypot(dx, dy) || 1;
        return [p[0] + (dx / l) * 1.1, p[1] + (dy / l) * 1.1];
      };
      ctx.save();
      ctx.beginPath();
      [d0, d1, d2].map(g).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.clip();
      ctx.transform(a, b, c, e, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - e * s0[1]);
      ctx.drawImage(im, 0, 0);
      ctx.restore();
    };
    // Put a rectangle of an image (sx, sy, sw, sh) on a 3D quad (A, B, C, Dq = clockwise from top left).
    // Split into nx x ny cells, so that perspective looks right on a 2D canvas.
    const drawTexturedQuad = (im, sx, sy, sw, sh, A, B, C, Dq, nx, ny) => {
      if (!im) {
        return;
      }
      const at = (u, v) => [0, 1, 2].map((i) => lerp(lerp(A[i], B[i], u), lerp(Dq[i], C[i], u), v));
      const g = [];
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const v = toCamera(at(i / nx, j / ny));
          g.push({
            v,
            s: v[1] > NEAR ? toScreen(v) : null,
            t: [sx + (sw * i) / nx, sy + (sh * j) / ny],
          });
        }
      }
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const a = g[j * (nx + 1) + i];
          const b = g[j * (nx + 1) + i + 1];
          const c = g[(j + 1) * (nx + 1) + i + 1];
          const d = g[(j + 1) * (nx + 1) + i];
          if (!(a.s && b.s && c.s && d.s)) {
            continue;
          }
          drawTriangle(im, a.t, b.t, c.t, a.s, b.s, c.s);
          drawTriangle(im, a.t, c.t, d.t, a.s, c.s, d.s);
        }
      }
    };
    // Canvas pixels per metre at a given depth.
    const pixelsAt = (d) => focal / d;
    // sky + photographed hills at infinity
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    let gradient = ctx.createLinearGradient(0, horizonY - height * 0.75, 0, horizonY);
    gradient.addColorStop(0, "#02040c");
    gradient.addColorStop(0.55, "#071335");
    gradient.addColorStop(1, "#1b3f8f");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    if (images.hill) {
      const hw = focal * 1.55;
      const hh = (hw * 397) / 1600;
      const yaw = Math.atan2(cam.x, cam.y + 2.5);
      let o = width / 2 - yaw * focal * 0.9 - hw * 0.5;
      while (o > 0) {
        o -= hw * 2;
      }
      for (let i = 0; o < width; i++, o += hw) {
        ctx.save();
        ctx.translate(o + (i % 2 ? hw : 0), horizonY - hh * 0.86);
        ctx.scale(i % 2 ? -1 : 1, 1);
        ctx.drawImage(images.hill, 0, 0, hw + 1, hh);
        ctx.restore();
      }
    }
    ctx.fillStyle = "#02040b";
    ctx.fillRect(0, horizonY, width, height);
    const stageCamera = toCamera([0, -6, 5]);
    const stageScreen = toScreen(stageCamera);
    const glowRadius = (focal * 17) / stageCamera[1];
    ctx.globalCompositeOperation = "lighter";
    gradient = ctx.createRadialGradient(
      stageScreen[0],
      stageScreen[1],
      0,
      stageScreen[0],
      stageScreen[1],
      glowRadius,
    );
    gradient.addColorStop(0, "rgba(60,120,255,.62)");
    gradient.addColorStop(0.45, "rgba(20,70,220,.26)");
    gradient.addColorStop(1, "rgba(0,20,90,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
    // --- Layer 2 ---
    // crowd
    // One entry per visible head: [depth, screenX, screenY, pixelsPerMetre, person]
    const heads = [];
    for (const c of crowd) {
      const a = c.x - cam.x;
      const b = c.y - cam.y;
      const d = a * forwardX + b * forwardY;
      if (d < (cam.nearLimit || 0.62)) {
        continue;
      }
      const r = a * rightX + b * rightY;
      const X = width / 2 + (focal * r) / d;
      const s = focal / d;
      if (X < -s * 0.6 || X > width + s * 0.6) {
        continue;
      }
      const Y = horizonY - (focal * (c.z - cam.eye)) / d;
      if (Y > height + 4) {
        continue;
      }
      if (!c.seated && Math.hypot(a, b) < 0.75) {
        continue;
      }
      if (!c.seated && d < 1.7 && Math.abs(r) < 0.42 && c.z > cam.eye - 0.02) {
        continue;
      }
      heads.push([d, X, Y, s, c]);
    }
    // Heads nearer than 2.8 m use the blurred sheet (crowd-heads-near.webp): the foreground is out of focus.
    const drawHead = (h) => {
      const m = CROWD_SPRITES[h[4].sprite];
      const s = h[3] / m.ppm;
      let l = 0;
      let q = s;
      while (q < 0.62 && l < 5) {
        q *= 2;
        l++;
      }
      let im = headMips[Math.min(l, headMips.length - 1)];
      let k = 1 / (1 << l);
      if (h[0] < 2.8 && images.near) {
        im = images.near;
        k = 0.5;
      }
      if (!im) {
        return;
      }
      // Standing people near the camera get a dark body under the cut-out.
      if (!h[4].seated && h[4].x !== undefined && h[0] < 15) {
        const b0 = h[2] + m.h * s - m.headY * s - h[3] * 0.12;
        const b1 = horizonY + (focal * cam.eye) / h[0];
        if (b1 > b0) {
          ctx.fillStyle = "#03071a";
          ctx.fillRect(h[1] - h[3] * 0.2, b0, h[3] * 0.4, b1 - b0);
        }
      }
      ctx.save();
      ctx.translate(h[1], h[2]);
      if (h[4].flip) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(im, m.x * k, m.y * k, m.w * k, m.h * k, -m.headX * s, -m.headY * s, m.w * s, m.h * s);
      ctx.restore();
    };
    for (const q of geometry.sections) {
      if (
        q.shape === "rect" ||
        (cam.x > q.bounds.x0 - 1 && cam.x < q.bounds.x1 + 1 && cam.y > q.bounds.y0 - 1 && cam.y < q.bounds.y1 + 1)
      ) {
        continue;
      }
      const l = q.rows[q.rows.length - 1];
      const o = [];
      for (let i = 0; i <= 8; i++) {
        const a = lerp(q.angle[0], q.angle[1], i / 8) / DEG;
        o.push([Math.sin(a) * q.rows[0].radius, Math.cos(a) * q.rows[0].radius, 0]);
      }
      for (let i = 8; i >= 0; i--) {
        const a = lerp(q.angle[0], q.angle[1], i / 8) / DEG;
        o.push([Math.sin(a) * (l.radius + 0.8), Math.cos(a) * (l.radius + 0.8), l.z + 0.5]);
      }
      fillPoly(o, "#050b22");
    }
    heads.sort((a, b) => b[0] - a[0]);
    // From here on, things that can cover each other wait in `items` as [depth, draw].
    const behindStage = aimDistance + 2;
    const items = [];
    let nextHead = 0;
    while (nextHead < heads.length && heads[nextHead][0] > behindStage) {
      drawHead(heads[nextHead++]);
    }
    // --- Layer 3 ---
    // stage
    const stageBox = geometry.stage;
    const stageLeftX = stageBox.x[0];
    const stageRightX = stageBox.x[1];
    const floorZ = stageBox.z;
    if (cam.x > stageLeftX) {
      fillPoly(
        [
          [stageLeftX, -9, floorZ],
          [stageLeftX, 0, floorZ],
          [stageLeftX, 0, 11],
          [stageLeftX, -9, 11],
        ],
        "#0a2a86",
      );
    }
    if (cam.x < stageRightX) {
      fillPoly(
        [
          [stageRightX, -9, floorZ],
          [stageRightX, 0, floorZ],
          [stageRightX, 0, 11],
          [stageRightX, -9, 11],
        ],
        "#0a2a86",
      );
    }
    drawTexturedQuad(
      images.stage,
      2,
      2,
      1196,
      457,
      [stageLeftX, -9, 10],
      [stageRightX, -9, 10],
      [stageRightX, -9, floorZ],
      [stageLeftX, -9, floorZ],
      12,
      3,
    );
    fillPoly(
      [
        [stageLeftX, -9, 10],
        [stageRightX, -9, 10],
        [stageRightX, -9, 11],
        [stageLeftX, -9, 11],
      ],
      "#081c5c",
    );
    drawTexturedQuad(
      images.stage,
      2,
      472,
      1196,
      296,
      [stageLeftX, 0, 11],
      [stageRightX, 0, 11],
      [stageRightX, -9, 11],
      [stageLeftX, -9, 11],
      10,
      4,
    );
    {
      const a = project([0, -9, floorZ]);
      const b = project([0, 0, floorZ]);
      if (
        tracePath([
          [stageLeftX, -10, floorZ],
          [stageRightX, -10, floorZ],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ])
      ) {
        gradient = ctx.createLinearGradient(0, a[1], 0, Math.max(b[1], a[1] + 2));
        gradient.addColorStop(0, "#8fc3ff");
        gradient.addColorStop(0.35, "#2f6cf2");
        gradient.addColorStop(1, "#071c58");
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = "screen";
    drawTexturedQuad(
      images.stage,
      2,
      862,
      1196,
      96,
      [-8.6, -5, 10.6],
      [8.6, -5, 10.6],
      [8.6, -5, 9.1],
      [-8.6, -5, 9.1],
      8,
      1,
    );
    // --- Layer 4 ---
    // light beams
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1;
      const A = toCamera([u * 9.5, -1, 10.7]);
      const bx = u * 9.5 * (i % 2 ? 0.15 : 1.15) + (i % 2 ? 3.2 * (u < 0 ? 1 : -1) : 0);
      const B = [toCamera([bx - 1.1, -6.5, floorZ]), toCamera([bx + 1.1, -6.5, floorZ])];
      if (A[1] < NEAR || B[0][1] < NEAR || B[1][1] < NEAR) {
        continue;
      }
      const a = toScreen(A);
      const b = toScreen(B[0]);
      const c = toScreen(B[1]);
      gradient = ctx.createLinearGradient(a[0], a[1], (b[0] + c[0]) / 2, b[1]);
      gradient.addColorStop(0, "rgba(205,228,255,.34)");
      gradient.addColorStop(1, "rgba(80,140,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(a[0] - 1, a[1]);
      ctx.lineTo(a[0] + 1, a[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.fill();
      const rr = pixelsAt(A[1]) * 0.42;
      gradient = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], rr);
      gradient.addColorStop(0, "rgba(240,248,255,.95)");
      gradient.addColorStop(0.25, "rgba(140,190,255,.5)");
      gradient.addColorStop(1, "rgba(40,90,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(a[0] - rr, a[1] - rr, rr * 2, rr * 2);
    }
    for (const [ax, bx, by, bz] of [
      [-10, -21, 22, 19],
      [-6.5, -9, 26, 22],
      [6.5, 9, 26, 22],
      [10, 21, 22, 19],
    ]) {
      const A = toCamera([ax, -1.5, 11]);
      const B = toCamera([bx, by * 0.35, bz]);
      if (A[1] < NEAR || B[1] < 1.5) {
        continue;
      }
      const a = toScreen(A);
      const b = toScreen(B);
      const w = pixelsAt(B[1]) * 1.5;
      gradient = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      gradient.addColorStop(0, "rgba(120,170,255,.34)");
      gradient.addColorStop(1, "rgba(60,110,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(a[0] - 1.5, a[1]);
      ctx.lineTo(a[0] + 1.5, a[1]);
      ctx.lineTo(b[0] + w, b[1]);
      ctx.lineTo(b[0] - w, b[1]);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    if (images.haze) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.5;
      const hw = (focal * 30) / stageCamera[1];
      ctx.drawImage(images.haze, stageScreen[0] - hw * 0.62, stageScreen[1] - hw * 0.3, hw, hw * 0.6);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    const figures = bandFigures();
    // Stand a drawn figure on the stage: feet at (X, Y, zz), h metres tall.
    const drawFigure = (im, X, Y, zz, h) => {
      const v = toCamera([X, Y, zz]);
      if (v[1] < NEAR) {
        return;
      }
      const s = toScreen(v);
      const k = (pixelsAt(v[1]) * h) / (im.height / 1.12);
      ctx.drawImage(im, s[0] - im.width * 0.4545 * k, s[1] - im.height * 0.9464 * k, im.width * k, im.height * k);
    };
    fillPoly(
      [
        [-1.9, -6.2, floorZ],
        [1.9, -6.2, floorZ],
        [1.9, -6.2, floorZ + 0.55],
        [-1.9, -6.2, floorZ + 0.55],
      ],
      "#06143c",
    );
    const band = [
      [figures.drum, 0, -7, floorZ + 0.55, 1.75],
      [figures.gtr, -5, -4.2, floorZ, 1.82],
      [figures.bass, 5, -4.4, floorZ, 1.86],
      [figures.sing, geometry.artist.x, geometry.artist.y, geometry.artist.z, geometry.artist.height],
    ].sort((a, b) => toCamera([b[1], b[2], 0])[1] - toCamera([a[1], a[2], 0])[1]);
    band.forEach((b) => drawFigure(...b));
    for (const mx of [-7.5, -2.6, 2.6, 7.5]) {
      fillPoly(
        [
          [mx - 0.45, -0.5, floorZ],
          [mx + 0.45, -0.5, floorZ],
          [mx + 0.38, -0.7, floorZ + 0.38],
          [mx - 0.38, -0.7, floorZ + 0.38],
        ],
        "#030816",
      );
    }
    if (cam.y > 0) {
      if (
        tracePath([
          [stageLeftX, 0, 0],
          [stageRightX, 0, 0],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ])
      ) {
        ctx.fillStyle = "#040a1f";
        ctx.fill();
      }
      fillPoly(
        [
          [stageLeftX, 0, floorZ - 0.08],
          [stageRightX, 0, floorZ - 0.08],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ],
        "#3f7dff",
      );
    }
    if (cam.x < stageLeftX) {
      fillPoly(
        [
          [stageLeftX, -10, 0],
          [stageLeftX, 0, 0],
          [stageLeftX, 0, floorZ],
          [stageLeftX, -10, floorZ],
        ],
        "#040a1f",
      );
    }
    if (cam.x > stageRightX) {
      fillPoly(
        [
          [stageRightX, -10, 0],
          [stageRightX, 0, 0],
          [stageRightX, 0, floorZ],
          [stageRightX, -10, floorZ],
        ],
        "#040a1f",
      );
    }
    if (images.haze) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.22;
      const hw = (focal * 34) / stageCamera[1];
      ctx.drawImage(images.haze, stageScreen[0] - hw * 0.32, stageScreen[1] - hw * 0.42, hw, hw * 0.66);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    // --- Layer 5 ---
    // roof beam
    // Depth of a floor point, used for sorting.
    const depthOf = (a, b) => toCamera([a, b, 0])[1];
    const roof = geometry.roof;
    items.push([
      depthOf(0, 0) - 0.1,
      () => {
        drawTexturedQuad(
          images.stage,
          2,
          782,
          1196,
          66,
          [roof.x[0], 0, roof.z[1]],
          [roof.x[1], 0, roof.z[1]],
          [roof.x[1], 0, roof.z[0]],
          [roof.x[0], 0, roof.z[0]],
          10,
          1,
        );
        if (cam.x < roof.x[0]) {
          drawTexturedQuad(
            images.stage,
            2,
            782,
            500,
            66,
            [roof.x[0], -9, roof.z[1]],
            [roof.x[0], 0, roof.z[1]],
            [roof.x[0], 0, roof.z[0]],
            [roof.x[0], -9, roof.z[0]],
            5,
            1,
          );
        }
        if (cam.x > roof.x[1]) {
          drawTexturedQuad(
            images.stage,
            2,
            782,
            500,
            66,
            [roof.x[1], 0, roof.z[1]],
            [roof.x[1], -9, roof.z[1]],
            [roof.x[1], -9, roof.z[0]],
            [roof.x[1], 0, roof.z[0]],
            5,
            1,
          );
        }
      },
    ]);
    // One face of a truss tower.
    const drawLattice = (A, B, z0, z1) => {
      fillPoly(
        [
          [...A, z0],
          [...B, z0],
          [...B, z1],
          [...A, z1],
        ],
        "rgba(6,14,40,.86)",
      );
      ctx.strokeStyle = "rgba(150,190,255,.62)";
      ctx.lineWidth = Math.max(1, height / 620);
      const n = 16;
      ctx.beginPath();
      let ok = true;
      for (let i = 0; i <= n; i++) {
        const v = toCamera([...(i % 2 ? B : A), lerp(z0, z1, i / n)]);
        if (v[1] < NEAR) {
          ok = false;
          break;
        }
        const s = toScreen(v);
        if (i) {
          ctx.lineTo(s[0], s[1]);
        } else {
          ctx.moveTo(s[0], s[1]);
        }
      }
      if (ok) {
        ctx.stroke();
      }
      for (const q of [A, B]) {
        const a = toCamera([...q, z0]);
        const b = toCamera([...q, z1]);
        if (a[1] < NEAR) {
          continue;
        }
        const p = toScreen(a);
        const r = toScreen(b);
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(r[0], r[1]);
        ctx.stroke();
      }
    };
    geometry.towers.forEach((t) => {
      const [a, b] = t.x;
      const [c, d] = t.y;
      items.push([
        depthOf((a + b) / 2, (c + d) / 2),
        () => {
          if (cam.x < a) {
            drawLattice([a, c], [a, d], ...t.z);
          }
          if (cam.x > b) {
            drawLattice([b, c], [b, d], ...t.z);
          }
          if (cam.y > d) {
            drawLattice([a, d], [b, d], ...t.z);
          }
        },
      ]);
    });
    geometry.screens.forEach((s) => {
      const [a, b] = s.x;
      const y = s.y;
      const [c, d] = s.z;
      items.push([
        depthOf((a + b) / 2, y),
        () => {
          fillPoly(
            [
              [a - 0.12, y, c - 0.12],
              [b + 0.12, y, c - 0.12],
              [b + 0.12, y, d + 0.12],
              [a - 0.12, y, d + 0.12],
            ],
            "#02050f",
          );
          if (cam.y > y + 0.05) {
            drawTexturedQuad(screenFeed, 1, 1, 618, 658, [a, y, d], [b, y, d], [b, y, c], [a, y, c], 6, 3);
            const m = toCamera([(a + b) / 2, y, (c + d) / 2]);
            if (m[1] > 1) {
              const p = toScreen(m);
              const r = pixelsAt(m[1]) * 7;
              ctx.globalCompositeOperation = "lighter";
              gradient = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
              gradient.addColorStop(0, "rgba(70,130,255,.2)");
              gradient.addColorStop(1, "rgba(0,30,120,0)");
              ctx.fillStyle = gradient;
              ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
              ctx.globalCompositeOperation = "source-over";
            }
          }
          if (cam.x < a) {
            fillPoly(
              [
                [a, y - 0.2, c],
                [a, y + 0.2, c],
                [a, y + 0.2, d],
                [a, y - 0.2, d],
              ],
              "#0a1430",
            );
          }
          if (cam.x > b) {
            fillPoly(
              [
                [b, y - 0.2, c],
                [b, y + 0.2, c],
                [b, y + 0.2, d],
                [b, y - 0.2, d],
              ],
              "#0a1430",
            );
          }
          if (cam.y <= y + 0.05) {
            ctx.strokeStyle = "rgba(110,150,230,.32)";
            ctx.lineWidth = Math.max(1, height / 700);
            for (let i = 1; i < 5; i++) {
              drawSegment([lerp(a, b, i / 5), y, c], [lerp(a, b, i / 5), y, d]);
              drawSegment([a, y, lerp(c, d, i / 5)], [b, y, lerp(c, d, i / 5)]);
            }
          }
        },
      ]);
    });
    // A 3D line, cut at the near limit.
    function drawSegment(p, q) {
      let a = toCamera(p);
      let b = toCamera(q);
      if (a[1] < NEAR && b[1] < NEAR) {
        return;
      }
      if (a[1] < NEAR) {
        const t = (NEAR - a[1]) / (b[1] - a[1]);
        a = [lerp(a[0], b[0], t), NEAR, lerp(a[2], b[2], t)];
      }
      if (b[1] < NEAR) {
        const t = (NEAR - b[1]) / (a[1] - b[1]);
        b = [lerp(b[0], a[0], t), NEAR, lerp(b[2], a[2], t)];
      }
      const s = toScreen(a);
      const r = toScreen(b);
      ctx.beginPath();
      ctx.moveTo(s[0], s[1]);
      ctx.lineTo(r[0], r[1]);
      ctx.stroke();
    }
    // sound desk
    const [deskX0, deskX1] = desk.x;
    const [deskY0, deskY1] = desk.y;
    const deskDepth = depthOf(cam.x > deskX1 ? deskX1 : cam.x < deskX0 ? deskX0 : cam.x, deskY1);
    items.push([
      deskDepth,
      () => {
        const bx = (z0, z1, c1, c2, c3) => {
          if (cam.eye > z1) {
            fillPoly(
              [
                [deskX0, deskY0, z1],
                [deskX1, deskY0, z1],
                [deskX1, deskY1, z1],
                [deskX0, deskY1, z1],
              ],
              c3,
            );
          }
          if (cam.eye < z0) {
            fillPoly(
              [
                [deskX0, deskY0, z0],
                [deskX1, deskY0, z0],
                [deskX1, deskY1, z0],
                [deskX0, deskY1, z0],
              ],
              "#02050f",
            );
          }
          if (cam.x < deskX0) {
            fillPoly(
              [
                [deskX0, deskY0, z0],
                [deskX0, deskY1, z0],
                [deskX0, deskY1, z1],
                [deskX0, deskY0, z1],
              ],
              c2,
            );
          }
          if (cam.x > deskX1) {
            fillPoly(
              [
                [deskX1, deskY0, z0],
                [deskX1, deskY1, z0],
                [deskX1, deskY1, z1],
                [deskX1, deskY0, z1],
              ],
              c2,
            );
          }
          fillPoly(
            [
              [deskX0, deskY1, z0],
              [deskX1, deskY1, z0],
              [deskX1, deskY1, z1],
              [deskX0, deskY1, z1],
            ],
            c1,
          );
        };
        ctx.strokeStyle = "#0b1a44";
        for (const [a, b] of [
          [deskX0, deskY0],
          [deskX1, deskY0],
        ]) {
          const d = depthOf(a, b);
          if (d > NEAR) {
            ctx.lineWidth = Math.max(1, pixelsAt(d) * 0.06);
            drawSegment([a, b, 0], [a, b, desk.canopy[0]]);
          }
        }
        if (cam.y > deskY0) {
          drawTexturedQuad(
            images.desk,
            0,
            0,
            900,
            269,
            [deskX0 + 0.15, 11.6, 1.62],
            [deskX1 - 0.15, 11.6, 1.62],
            [deskX1 - 0.15, 11.9, 0.85],
            [deskX0 + 0.15, 11.9, 0.85],
            6,
            1,
          );
        }
        [
          [-1.7, 12.6, 7],
          [0.15, 12.8, 0],
          [1.75, 12.5, 6],
        ].forEach(([a, b, sp]) => {
          const v = toCamera([a, b, desk.crew[1] - 0.06]);
          if (v[1] > 0.7) {
            const s = toScreen(v);
            drawHead([
              v[1],
              s[0],
              s[1],
              pixelsAt(v[1]),
              {
                sprite: sp,
                flip: a > 0,
              },
            ]);
          }
        });
        bx(0, desk.console[1], "#050b20", "#040918", "#0a1840");
        ctx.strokeStyle = "rgba(120,170,255,.75)";
        ctx.lineWidth = Math.max(1, height / 520);
        drawSegment([deskX0, deskY1, 1.2], [deskX1, deskY1, 1.2]);
        ctx.strokeStyle = "#0b1a44";
        for (const a of [deskX0, deskX1]) {
          const d = depthOf(a, deskY1);
          if (d > NEAR) {
            ctx.lineWidth = Math.max(1, pixelsAt(d) * 0.06);
            drawSegment([a, deskY1, 0], [a, deskY1, desk.canopy[0]]);
          }
        }
        bx(desk.canopy[0], desk.canopy[1], "#0a1533", "#070f28", "#101f4c");
        ctx.strokeStyle = "rgba(120,170,255,.5)";
        ctx.lineWidth = Math.max(1, height / 520);
        drawSegment([deskX0, deskY1, 3], [deskX1, deskY1, 3]);
        drawSegment([deskX0, deskY0, 3], [deskX1, deskY0, 3]);
      },
    ]);
    items.sort((a, b) => b[0] - a[0]);
    let nextItem = 0;
    for (; nextHead < heads.length; nextHead++) {
      while (nextItem < items.length && items[nextItem][0] > heads[nextHead][0]) {
        items[nextItem++][1]();
      }
      drawHead(heads[nextHead]);
    }
    while (nextItem < items.length) {
      items[nextItem++][1]();
    }
    // --- Layer 6 ---
    // distance haze + vignette
    const hazeAmount = clamp((aimDistance - 18) / 26, 0, 1);
    ctx.globalCompositeOperation = "screen";
    gradient = ctx.createLinearGradient(0, stageScreen[1] - height * 0.3, 0, stageScreen[1] + height * 0.42);
    gradient.addColorStop(0, "rgba(20,50,140,0)");
    gradient.addColorStop(0.6, "rgba(38,84,200," + (0.05 + 0.17 * hazeAmount) + ")");
    gradient.addColorStop(1, "rgba(20,50,140,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
    gradient = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      height * 0.4,
      width / 2,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    gradient.addColorStop(0, "rgba(1,3,12,0)");
    gradient.addColorStop(1, "rgba(1,3,12,.62)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    // --- Layer 7 ---
    // Whatever blocks the view is outlined in amber.
    // the drawing, same camera
    if (lineOpacity > 0) {
      ctx.globalAlpha = lineOpacity;
      ctx.lineCap = "round";
      const lw = Math.max(1, height / 480);
      const W1 = WHITE + ".92)";
      const W2 = WHITE + ".5)";
      const E = (b, c, w) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        const [a0, a1] = b.x;
        const [b0, b1] = b.y;
        const [c0, c1] = b.z;
        for (const z of [c0, c1]) {
          drawSegment([a0, b0, z], [a1, b0, z]);
          drawSegment([a0, b1, z], [a1, b1, z]);
          drawSegment([a0, b0, z], [a0, b1, z]);
          drawSegment([a1, b0, z], [a1, b1, z]);
        }
        for (const a of [a0, a1]) {
          for (const b2 of [b0, b1]) {
            drawSegment([a, b2, c0], [a, b2, c1]);
          }
        }
      };
      ctx.shadowColor = "rgba(0,10,50,.8)";
      ctx.shadowBlur = 3;
      E(
        {
          x: stageBox.x,
          y: stageBox.y,
          z: [0, floorZ],
        },
        W1,
        lw,
      );
      ctx.strokeStyle = W2;
      ctx.lineWidth = lw;
      drawSegment([stageLeftX, -9, floorZ], [stageLeftX, -9, 10]);
      drawSegment([stageRightX, -9, floorZ], [stageRightX, -9, 10]);
      drawSegment([stageLeftX, -9, 10], [stageRightX, -9, 10]);
      geometry.towers.forEach((t) => E(t, blockedBy === "tower" ? AMBER : W2, blockedBy === "tower" ? lw * 1.5 : lw));
      E(roof, W2, lw);
      geometry.screens.forEach((s) => {
        const o = blockedBy === "screen-" + s.id;
        ctx.strokeStyle = o ? AMBER : W1;
        ctx.lineWidth = o ? lw * 1.7 : lw * 1.2;
        const [a, b] = s.x;
        const [c, d] = s.z;
        const y = s.y;
        drawSegment([a, y, c], [b, y, c]);
        drawSegment([b, y, c], [b, y, d]);
        drawSegment([b, y, d], [a, y, d]);
        drawSegment([a, y, d], [a, y, c]);
      });
      [desk.console, desk.canopy].forEach((z) =>
        E(
          {
            x: desk.x,
            y: desk.y,
            z,
          },
          blockedBy === "desk" ? AMBER : W2,
          blockedBy === "desk" ? lw * 1.5 : lw,
        ),
      );
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }
  // ============================================================ 11. drawPlan: the inset with the sight cone
  // Top view, stage at the top. place = a group, or { x, y, section } while it moves.
  // The caller animates the point between two seats (480 ms, ease-out cubic).
  function drawPlan(canvas, place) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) {
      return;
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    const scale = Math.min(width / 73, height / 52);
    const toX = (a) => width / 2 + a * scale;
    const toY = (b) => height / 2 + (b - 12.2) * scale;
    ctx.clearRect(0, 0, width, height);
    geometry.sections.forEach((q) => {
      const me = place.section && place.section.id === q.id;
      ctx.fillStyle = me ? "rgba(255,255,255,.55)" : "rgba(160,190,255,.26)";
      ctx.beginPath();
      if (q.shape === "rect") {
        ctx.rect(toX(q.x[0]), toY(q.y[0]), (q.x[1] - q.x[0]) * scale, (q.y[1] - q.y[0]) * scale);
      } else {
        const a0 = Math.PI / 2 - q.angle[0] / DEG;
        const a1 = Math.PI / 2 - q.angle[1] / DEG;
        const r0 = q.rows[0].radius * scale;
        const r1 = (q.rows[q.rows.length - 1].radius + 0.8) * scale;
        ctx.arc(toX(0), toY(0), r1, a0, a1, true);
        ctx.arc(toX(0), toY(0), r0, a1, a0, false);
        ctx.closePath();
      }
      ctx.fill();
    });
    ctx.fillStyle = "rgba(2,77,223,.75)";
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(0));
    ctx.arc(toX(0), toY(0), 14 * scale, Math.PI / 2 - 78 / DEG, Math.PI / 2 + 78 / DEG);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.fillRect(toX(desk.x[0]), toY(desk.y[0]), 5.4 * scale, 2.7 * scale);
    ctx.fillStyle = "#fff";
    ctx.fillRect(toX(-11), toY(-10), 22 * scale, 10 * scale);
    geometry.screens.forEach((q) => ctx.fillRect(toX(q.x[0]), toY(-2) - 1.2, 6.2 * scale, 2.4));
    // The cone opens to the stage corners that the person really faces, which differ in the side sections.
    const coneEnds =
      place.y < 0
        ? [
            [Math.sign(place.x) * 11, 0],
            [Math.sign(place.x) * 11, -10],
          ]
        : place.y < 4 && Math.abs(place.x) > 18
          ? [
              [Math.sign(place.x) * 11, -10],
              [-Math.sign(place.x) * 11, 0],
            ]
          : [
              [-11, 0],
              [11, 0],
            ];
    ctx.fillStyle = "rgba(255,178,36,.38)";
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(toX(place.x), toY(place.y));
    ctx.lineTo(toX(coneEnds[0][0]), toY(coneEnds[0][1]));
    ctx.lineTo(toX(coneEnds[1][0]), toY(coneEnds[1][1]));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(toX(place.x), toY(place.y));
    ctx.lineTo(toX(0), toY(-2.5));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.strokeStyle = "#0a0f22";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(toX(place.x), toY(place.y), Math.max(4, width / 40), 0, 7);
    ctx.fill();
    ctx.stroke();
  }

  // ============================================================ 12. MapView: the venue map
  // Trees around the venue, from the same seeded sequence as the crowd.
  const trees = [];
  (() => {
    for (let i = 0; i < 900; i++) {
      const a = random() * 6.28;
      const r = 40 + random() * 46;
      const x = Math.sin(a) * r;
      const y = 8 + Math.cos(a) * r * 0.9;
      if (y < 30 && Math.abs(x) < 34) {
        continue;
      }
      if (Math.hypot(x, y) < 39) {
        continue;
      }
      trees.push([x, y, 0.7 + random() * 1.2, random()]);
    }
    trees.sort((a, b) => a[1] - b[1]);
  })();
  // One canvas and one tilted camera { x, y, z: aim point in metres, scale: px per metre, pitch: radians }.
  // Zooming is the navigation: overview and section are two targets of the same camera.
  // handlers: section(id | null), pick(group), fail(seat, nearestGroup, isSold), soldOut(section)
  class MapView {
    constructor(canvas, handlers) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.handlers = handlers;
      this.insets = {
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      };
      this.sectionId = null;
      this.selection = null;
      this.ghost = null;
      this.groupSize = 2;
      this.raf = 0;
      this.cam = null;
      this.dead = false;
      this.hoveredSection = null;
      const listen = (e, f, o) => canvas.addEventListener(e, f, o);
      let drag = null;
      const positionOf = (e) => {
        const r = canvas.getBoundingClientRect();
        const k = r.width / canvas.clientWidth || 1;
        return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
      };
      // A press that moves more than 5 px inside a section drags the map; otherwise it is a click.
      listen("pointerdown", (e) => {
        const p = positionOf(e);
        drag = {
          start: p,
          last: p,
          moved: false,
        };
      });
      listen("pointermove", (e) => {
        const p = positionOf(e);
        if (drag) {
          if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) > 5 && this.sectionId) {
            drag.moved = true;
          }
          if (drag.moved) {
            cancelAnimationFrame(this.raf);
            const s = this.cam.scale;
            this.cam.x -= (p[0] - drag.last[0]) / s;
            this.cam.y -= (p[1] - drag.last[1]) / s / Math.sin(this.cam.pitch);
            drag.last = p;
            this.ghost = null;
            this.draw();
            return;
          }
        }
        if (e.pointerType !== "touch") {
          this.hover(p);
        }
      });
      listen("pointerup", (e) => {
        const d = drag;
        drag = null;
        if (d && !d.moved) {
          this.click(positionOf(e));
        }
      });
      listen("pointercancel", () => (drag = null));
      listen("pointerleave", () => {
        drag = null;
        if (this.ghost || this.hoveredSection) {
          this.ghost = null;
          this.hoveredSection = null;
          this.redraw();
        }
      });
      listen(
        // Wheel in on the overview = open the section under the pointer. Wheel out near the overview = back to it.
        "wheel",
        (e) => {
          e.preventDefault();
          if (!this.cam) {
            return;
          }
          const p = positionOf(e);
          if (e.deltaY < 0 && !this.sectionId) {
            const s = this.sectionAt(p);
            if (s) {
              this.handlers.section(s === "P" ? "P" : s.id);
            }
            return;
          }
          const all = this.overview();
          const s = clamp(this.cam.scale * Math.exp(-e.deltaY * 0.0016), all.scale, 74);
          if (this.sectionId && s < all.scale * 1.22 && e.deltaY > 0) {
            this.handlers.section(null);
            return;
          }
          if (!this.sectionId) {
            return;
          }
          cancelAnimationFrame(this.raf);
          this.cam.scale = s;
          this.draw();
        },
        {
          passive: false,
        },
      );
      this.ro = new ResizeObserver(() => {
        if (this.cam) {
          this.cam = this.target();
          this.draw();
        }
      });
      this.ro.observe(canvas);
      whenReady(() => this.redraw());
      try {
        document.fonts.load("600 14px Archivo").then(() => this.redraw());
        document.fonts.ready.then(() => this.redraw());
      } catch (e) {}
    }
    size() {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      return {
        w,
        h,
        fw: w - this.insets.left - this.insets.right,
        fh: h - this.insets.top - this.insets.bottom,
      };
    }
    // Camera for the whole venue. Narrow boxes look more from above, so the venue fits the width.
    overview() {
      const { w, fw, fh } = this.size();
      const narrow = fw < 700;
      const pitch = narrow ? 1.42 : 1.0;
      const scale = Math.min(
        (fw * (narrow ? 0.99 : 0.93)) / (narrow ? 69.5 : 72),
        (fh * 0.98) / (50 * Math.sin(pitch) + (narrow ? 4 : 5)),
      );
      return {
        x: 0,
        y: narrow ? 12.5 : 11.2,
        z: 3,
        scale,
        pitch,
      };
    }
    // Where the camera should be for the current state: overview, section, or section with a selected group.
    target() {
      const { fw, fh } = this.size();
      if (!this.sectionId) {
        return this.overview();
      }
      const box = this.sectionId === "P" ? PIT_BOUNDS : sectionsById[this.sectionId].bounds;
      const pitch = 1.3;
      let scale = Math.min((fw * 0.84) / (box.x1 - box.x0), (fh * 0.8) / ((box.y1 - box.y0) * Math.sin(pitch)));
      let x = (box.x0 + box.x1) / 2;
      let y = (box.y0 + box.y1) / 2;
      if (this.selection && this.selection.section.id === this.sectionId && !this.selection.pit) {
        const s2 = clamp(scale, Math.min(36, fw / 9), 60);
        if (s2 > scale) {
          x = lerp(x, this.selection.x, 0.75);
          y = lerp(y, this.selection.y, 0.75);
        }
        scale = s2;
      }
      return {
        x,
        y,
        z: box.z,
        scale: Math.min(scale, 60),
        pitch,
      };
    }
    // Glide there. Scale is interpolated on a log curve, so the zoom feels even.
    fly(duration) {
      const to = this.target();
      cancelAnimationFrame(this.raf);
      if (!this.cam || !duration || prefersReducedMotion()) {
        this.cam = to;
        this.redraw();
        return;
      }
      const from = {
        ...this.cam,
      };
      const startTime = performance.now();
      const logFrom = Math.log(from.scale);
      const logTo = Math.log(to.scale);
      const frame = (n) => {
        if (this.dead) {
          return;
        }
        const u = clamp((n - startTime) / duration, 0, 1);
        const k = easeInOutCubic(u);
        this.cam = {
          x: lerp(from.x, to.x, k),
          y: lerp(from.y, to.y, k),
          z: lerp(from.z, to.z, k),
          pitch: lerp(from.pitch, to.pitch, k),
          scale: Math.exp(lerp(logFrom, logTo, k)),
        };
        this.draw();
        if (u < 1) {
          this.raf = requestAnimationFrame(frame);
        }
      };
      this.raf = requestAnimationFrame(frame);
    }
    redraw() {
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(() => {
        if (!this.cam || !this.canvas.width) {
          this.cam = this.target();
        }
        this.draw();
      });
    }
    // set({ sectionId, selection, groupSize, insets, duration }): the only way in for state.
    // insets = the parts of the canvas covered by UI, so the camera centres on what is left. Default glide 700 ms.
    set(next) {
      const cameraChanged =
        (next.sectionId !== undefined && next.sectionId !== this.sectionId) ||
        (next.insets && JSON.stringify(next.insets) !== JSON.stringify(this.insets)) ||
        (next.selection !== undefined &&
          (next.selection && next.selection.key) !== (this.selection && this.selection.key));
      Object.assign(this, next);
      this.ghost = null;
      if (cameraChanged) {
        this.hoveredSection = null;
      }
      if (cameraChanged) {
        this.fly(next.duration == null ? 700 : next.duration);
      } else {
        this.redraw();
      }
    }
    // Returns project(x, y, z) -> [canvasX, canvasY, pixelsPerMetre].
    projection() {
      const { w, h, fw, fh } = this.size();
      const cam = this.cam;
      const focal = Math.max(h, w) * 2.1;
      const cameraDistance = focal / cam.scale;
      const sinPitch = Math.sin(cam.pitch);
      const cosPitch = Math.cos(cam.pitch);
      const centreX = this.insets.left + fw / 2;
      const centreY = this.insets.top + fh / 2;
      return (x, y, z) => {
        const a = x - cam.x;
        const b = y - cam.y;
        const e = z - cam.z;
        const d = cameraDistance - b * cosPitch - e * sinPitch;
        const k = focal / d;
        return [centreX + a * k, centreY + (b * sinPitch - e * cosPitch) * k, k];
      };
    }
    // What section is under a point: a visible label, then the terrace floor, the pit, a back wall, the nearest seat.
    // Returns a section, "P" for the standing area, or null.
    // the current transform also applies to a Path2D in isPointInPath, so test in raw device pixels
    sectionAt(point) {
      const ctx = this.ctx;
      const deviceX = point[0] * this.pixelRatio;
      const deviceY = point[1] * this.pixelRatio;
      const topmostFirst = [...geometry.sections].reverse();
      const toResult = (s) => (s === "P" ? "P" : sectionsById[s]);
      for (const l of this.labelBoxes || []) {
        if (point[0] >= l[1] && point[0] <= l[1] + l[3] && point[1] >= l[2] && point[1] <= l[2] + l[4]) {
          return toResult(l[0]);
        }
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      let found =
        topmostFirst.find((s) => s.floorPath && ctx.isPointInPath(s.floorPath, deviceX, deviceY)) ||
        (this.pitPath && ctx.isPointInPath(this.pitPath, deviceX, deviceY) ? "P" : null) ||
        topmostFirst.find((s) => s.wallPath && ctx.isPointInPath(s.wallPath, deviceX, deviceY)) ||
        null;
      ctx.restore();
      if (!found) {
        let bd = Math.max(9, this.cam.scale * 0.7);
        for (const q of allSeats) {
          const d = Math.hypot(q.screenX - point[0], q.screenY - point[1]);
          if (d < bd) {
            bd = d;
            found = q.sectionRef;
          }
        }
      }
      return found;
    }
    // The nearest seat of the open section, within half a metre or 13 px, whichever is larger (touch target).
    seatAt(point) {
      if (!this.sectionId || this.sectionId === "P" || !sectionsById[this.sectionId]) {
        return null;
      }
      let best = null;
      let bestDistance = Math.max(13, this.cam.scale * 0.5);
      for (const r of sectionsById[this.sectionId].rows) {
        for (const q of r.seats) {
          const d = Math.hypot(q.screenX - point[0], q.screenY - point[1]);
          if (d < bestDistance) {
            bestDistance = d;
            best = q;
          }
        }
      }
      return best;
    }
    // Canvas point -> floor point in the standing area, by bisection on y.
    pitPointAt(point) {
      const { fw, fh } = this.size();
      const c = this.cam;
      const project = this.projection();
      let low = -2;
      let high = 16;
      for (let i = 0; i < 30; i++) {
        const m = (low + high) / 2;
        if (project(0, m, 0)[1] < point[1]) {
          low = m;
        } else {
          high = m;
        }
      }
      const k = project(0, low, 0);
      return [(point[0] - k[0]) / k[2], low];
    }
    // Ghost group under the pointer, or the nearest place that fits when this seat has no room for the group.
    hover(point) {
      const seat = this.seatAt(point);
      const section = this.sectionAt(point);
      let ghost = null;
      if (seat && seat.state !== "sold") {
        const g = fitGroup(seat, this.groupSize);
        ghost = g
          ? {
              group: g,
            }
          : {
              failedSeat: seat,
              group: nearestGroup(seat, this.groupSize, seat.sectionRef),
            };
      }
      const hoveredId = section ? (section === "P" ? "P" : section.id) : null;
      this.canvas.style.cursor =
        ghost ||
        (hoveredId &&
          hoveredId !== this.sectionId &&
          !(sectionsById[hoveredId] && sectionsById[hoveredId].soldOut)) ||
        hoveredId === "P"
          ? "pointer"
          : this.sectionId
            ? "grab"
            : "default";
      if (
        (ghost && ghost.group && ghost.group.key) !== (this.ghost && this.ghost.group && this.ghost.group.key) ||
        !!(ghost && ghost.failedSeat) !== !!(this.ghost && this.ghost.failedSeat) ||
        hoveredId !== this.hoveredSection
      ) {
        this.ghost = ghost;
        this.hoveredSection = hoveredId;
        this.draw();
      }
    }
    // Seat of the open section -> pick or fail. Standing area -> a point, kept inside the area and off the sound desk.
    // Another section -> open it, or report that it is sold out.
    click(point) {
      const seat = this.seatAt(point);
      const section = this.sectionAt(point);
      if (seat && (!section || section === "P" || section.id === this.sectionId)) {
        if (seat.state === "sold") {
          const n = nearestGroup(seat, this.groupSize, seat.sectionRef);
          this.handlers.fail(seat, n, true);
          return;
        }
        const g = fitGroup(seat, this.groupSize);
        if (g) {
          this.handlers.pick(g);
        } else {
          this.handlers.fail(seat, nearestGroup(seat, this.groupSize, seat.sectionRef), false);
        }
        return;
      }
      if (section === "P") {
        if (this.sectionId === "P") {
          let [a, b] = this.pitPointAt(point);
          b = clamp(b, 1.6, 13.4);
          const r = Math.hypot(a, b);
          if (r > 13.2) {
            a *= 13.2 / r;
            b *= 13.2 / r;
          }
          if (Math.abs(a) < 3.2 && b > 10.2) {
            b = 10;
          }
          this.handlers.pick(standingGroup(this.groupSize, a, b));
        } else {
          this.handlers.section("P");
        }
      } else if (section) {
        if (section.soldOut) {
          this.handlers.soldOut(section);
        } else if (section.id !== this.sectionId) {
          this.handlers.section(section.id);
        }
      }
    }
    draw() {
      const canvas = this.canvas;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (this.dead || !width || !height || imagesPending > 0) {
        return;
      }
      if (!this.cam) {
        this.cam = this.target();
      }
      const ratio = (this.pixelRatio = Math.min(2, window.devicePixelRatio || 1));
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      const ctx = this.ctx;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const project = this.projection();
      const cam = this.cam;
      const scale = cam.scale;
      const overview = this.overview();
      // 0 on the overview, 1 in a section: labels and beams fade by it.
      const zoom = clamp((scale / overview.scale - 1.15) / 1.1, 0, 1);
      ctx.fillStyle = "#040818";
      ctx.fillRect(0, 0, width, height);
      const glow = project(0, 9, 0);
      let gradient = ctx.createRadialGradient(glow[0], glow[1], 0, glow[0], glow[1], scale * 62);
      gradient.addColorStop(0, "#16306e");
      gradient.addColorStop(0.55, "#0b1a42");
      gradient.addColorStop(1, "#050a1c");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      for (const [a, b, r, q] of trees) {
        const p = project(a, b, 1);
        const R = r * p[2];
        if (p[0] < -R || p[0] > width + R || p[1] < -R || p[1] > height + R) {
          continue;
        }
        ctx.fillStyle = q < 0.4 ? "#061029" : q < 0.8 ? "#081432" : "#0b1b40";
        ctx.beginPath();
        ctx.arc(p[0], p[1], R, 0, 7);
        ctx.fill();
      }
      const fillPoly = (pts, f) => {
        ctx.beginPath();
        pts.forEach((q, i) => {
          const p = project(...q);
          if (i) {
            ctx.lineTo(p[0], p[1]);
          } else {
            ctx.moveTo(p[0], p[1]);
          }
        });
        ctx.closePath();
        if (f) {
          ctx.fillStyle = f;
          ctx.fill();
        }
      };
      const arcPoints = (r, a0, a1, z, n) => {
        const o = [];
        for (let i = 0; i <= n; i++) {
          const a = lerp(a0, a1, i / n) / 57.2958;
          o.push([Math.sin(a) * r, Math.cos(a) * r, z]);
        }
        return o;
      };
      // apron + pit
      fillPoly([...arcPoints(17.6, -84, 84, 0, 40), [0, -2, 0]], "#0d1d49");
      const pitShape = new Path2D();
      [...arcPoints(14, -78, 78, 0, 40), [2, 0, 0], [-2, 0, 0]].forEach((q, i) => {
        const p = project(...q);
        if (i) {
          pitShape.lineTo(p[0], p[1]);
        } else {
          pitShape.moveTo(p[0], p[1]);
        }
      });
      pitShape.closePath();
      const pitHitShape = new Path2D();
      [...arcPoints(14, -78, 78, 0, 40), [10.9, 0, 0], [-10.9, 0, 0]].forEach((q, i) => {
        const p = project(...q);
        if (i) {
          pitHitShape.lineTo(p[0] * ratio, p[1] * ratio);
        } else {
          pitHitShape.moveTo(p[0] * ratio, p[1] * ratio);
        }
      });
      pitHitShape.closePath();
      this.pitPath = pitHitShape;
      ctx.fillStyle = this.hoveredSection === "P" && this.sectionId !== "P" ? "#1660ff" : "#0A4BE0";
      ctx.globalAlpha = this.sectionId && this.sectionId !== "P" ? 0.45 : 1;
      ctx.fill(pitShape);
      ctx.globalAlpha = 1;
      // stage
      const beam = (a, b, al) => {
        const p = project(...a);
        const q = project(...b);
        const g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]);
        g.addColorStop(0, "rgba(170,205,255," + al + ")");
        g.addColorStop(1, "rgba(40,100,255,0)");
        ctx.fillStyle = g;
        const W = q[2] * 2.4;
        ctx.beginPath();
        ctx.moveTo(p[0] - 1.5, p[1]);
        ctx.lineTo(p[0] + 1.5, p[1]);
        ctx.lineTo(q[0] + W, q[1]);
        ctx.lineTo(q[0] - W, q[1]);
        ctx.fill();
      };
      const STAGE_X = 11;
      fillPoly([
        [-STAGE_X, -10, 1.5],
        [STAGE_X, -10, 1.5],
        [STAGE_X, 0, 1.5],
        [-STAGE_X, 0, 1.5],
      ]);
      {
        const a = project(0, -10, 1.5);
        const b = project(0, 0, 1.5);
        gradient = ctx.createLinearGradient(0, a[1], 0, b[1]);
        gradient.addColorStop(0, "#cfe4ff");
        gradient.addColorStop(0.5, "#4a86ff");
        gradient.addColorStop(1, "#1546b8");
        ctx.fillStyle = gradient;
        ctx.fill();
      }
      fillPoly(
        [
          [-STAGE_X, 0, 1.5],
          [STAGE_X, 0, 1.5],
          [STAGE_X, 0, 0],
          [-STAGE_X, 0, 0],
        ],
        "#071233",
      );
      const backdrop = images.stage;
      if (backdrop) {
        const a = project(-STAGE_X, -9, 10);
        const b = project(STAGE_X, -9, 10);
        const d = project(-STAGE_X, -9, 1.5);
        const H = d[1] - a[1];
        if (H > 2) {
          ctx.drawImage(backdrop, 2, 2, 1196, 457, a[0], a[1], b[0] - a[0], H);
        }
      }
      bandFigures();
      [
        [figureCache.drum, 0, -7],
        [figureCache.gtr, -5, -4.2],
        [figureCache.bass, 5, -4.4],
        [figureCache.sing, 0, -2.5],
      ].forEach(([f, a, b]) => {
        const p = project(a, b, 1.5);
        const q = project(a, b, 3.35);
        const H = Math.max(p[1] - q[1], p[2] * 0.75) * 1.12;
        ctx.drawImage(f, p[0] - H * 0.49, p[1] - H * 0.95, H * 0.98, H);
      });
      geometry.screens.forEach((q) => {
        const a = project(q.x[0], q.y, q.z[1]);
        const b = project(q.x[1], q.y, q.z[0]);
        ctx.fillStyle = "#02050f";
        ctx.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2);
        if (screenFeed) {
          ctx.drawImage(screenFeed, 0, 0, 620, 660, a[0], a[1], b[0] - a[0], b[1] - a[1]);
        }
      });
      ctx.strokeStyle = "rgba(190,212,255,.55)";
      ctx.lineWidth = Math.max(1, scale * 0.05);
      const drawLine = (a, b) => {
        const p = project(...a);
        const q = project(...b);
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.stroke();
      };
      for (const y of [0, -9]) {
        drawLine([-11.5, y, 11.4], [11.5, y, 11.4]);
      }
      for (let i = 0; i <= 4; i++) {
        drawLine([-11.5 + i * 5.75, 0, 11.4], [-11.5 + i * 5.75, -9, 11.4]);
      }
      for (const a of [-11.5, 11.5]) {
        drawLine([a, 0, 0], [a, 0, 11.4]);
        drawLine([a, -9, 0], [a, -9, 11.4]);
      }
      ctx.globalCompositeOperation = "lighter";
      for (const [a, b, y] of [
        [-9, -24, 20],
        [-5, -11, 26],
        [0, 0, 29],
        [5, 11, 26],
        [9, 24, 20],
      ]) {
        beam([a, 0, 11], [b, y, 3], 0.3 * (1 - zoom * 0.75));
      }
      const stageCentre = project(0, -3, 2);
      const radius = scale * 26;
      gradient = ctx.createRadialGradient(stageCentre[0], stageCentre[1], 0, stageCentre[0], stageCentre[1], radius);
      gradient.addColorStop(0, "rgba(80,140,255,.42)");
      gradient.addColorStop(1, "rgba(10,40,160,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(stageCentre[0] - radius, stageCentre[1] - radius, radius * 2, radius * 2);
      ctx.globalCompositeOperation = "source-over";
      // pit crowd
      ctx.fillStyle = this.sectionId === "P" ? "rgba(3,12,48,.72)" : "rgba(3,12,48,.6)";
      ctx.beginPath();
      for (const q of pitCrowd) {
        const p = project(q.x, q.y, 1.6);
        const r = 0.17 * p[2];
        ctx.moveTo(p[0] + r, p[1]);
        ctx.arc(p[0], p[1], r, 0, 7);
      }
      ctx.fill();
      ctx.fillStyle = "rgba(170,205,255,.6)";
      ctx.beginPath();
      for (const q of pitCrowd) {
        const p = project(q.x, q.y, 1.7);
        const r = 0.08 * p[2];
        ctx.moveTo(p[0] + r, p[1] - r);
        ctx.arc(p[0], p[1] - r, r, 0, 7);
      }
      ctx.fill();
      {
        const a = project(desk.x[0], desk.y[0], 3);
        const b = project(desk.x[1], desk.y[1], 3);
        fillPoly(
          [
            [desk.x[0], desk.y[1], 3],
            [desk.x[1], desk.y[1], 3],
            [desk.x[1], desk.y[1], 0],
            [desk.x[0], desk.y[1], 0],
          ],
          "#050c24",
        );
        ctx.fillStyle = "#22366f";
        ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
        if (scale > 7.5 && b[0] - a[0] > 58) {
          ctx.fillStyle = "#dbe6ff";
          ctx.font = "600 " + clamp(scale * 0.62, 10, 15) + "px Archivo, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("Ses masası", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        }
      }
      // terraces
      const terraceColors = {
        1: ["#33426e", "#3e4f80"],
        2: ["#1a4a78", "#20598e"],
        3: ["#3a3478", "#473f8e"],
      };
      for (const section of geometry.sections) {
        const isActive = this.sectionId === section.id;
        const isDimmed = this.sectionId && !isActive;
        const isHovered = this.hoveredSection === section.id && !isActive && !section.soldOut;
        const rowColors = terraceColors[section.category];
        const STEPS = 14;
        const rows = section.rows;
        const lastRow = rows[rows.length - 1];
        const floorPath = new Path2D();
        const outline =
          section.shape === "rect"
            ? (() => {
                const X0 = section.x[0];
                const X1 = section.x[1];
                const [a, b] = section.y;
                return [
                  [X0, a, 1.8],
                  [X1, a, 1.8],
                  [X1, b, 1.8],
                  [X0, b, 1.8],
                ];
              })()
            : [
                ...arcPoints(rows[0].radius, section.angle[0], section.angle[1], rows[0].z, STEPS),
                ...arcPoints(lastRow.radius + 0.86, section.angle[1], section.angle[0], lastRow.z, STEPS),
              ];
        outline.forEach((v, i) => {
          const p = project(...v);
          if (i) {
            floorPath.lineTo(p[0] * ratio, p[1] * ratio);
          } else {
            floorPath.moveTo(p[0] * ratio, p[1] * ratio);
          }
        });
        floorPath.closePath();
        section.floorPath = floorPath;
        const wallPath = new Path2D();
        (section.shape === "rect"
          ? [
              [section.x[0], section.y[1], 2],
              [section.x[1], section.y[1], 2],
              [section.x[1], section.y[1], 0],
              [section.x[0], section.y[1], 0],
            ]
          : [
              ...arcPoints(lastRow.radius + 0.86, section.angle[0], section.angle[1], lastRow.z, STEPS),
              ...arcPoints(lastRow.radius + 0.86, section.angle[1], section.angle[0], 0, STEPS),
            ]
        ).forEach((v, i) => {
          const p = project(...v);
          if (i) {
            wallPath.lineTo(p[0] * ratio, p[1] * ratio);
          } else {
            wallPath.moveTo(p[0] * ratio, p[1] * ratio);
          }
        });
        wallPath.closePath();
        section.wallPath = wallPath;
        ctx.globalAlpha = isDimmed ? 0.5 : 1;
        if (section.shape === "rect") {
          const sg = Math.sign(section.x[0]);
          rows.forEach((r, i) => {
            const a = Math.abs(r.seats[0].x) - 0.42;
            fillPoly(
              [
                [sg * a, section.y[0], r.z],
                [sg * (a + 0.86), section.y[0], r.z],
                [sg * (a + 0.86), section.y[1], r.z],
                [sg * a, section.y[1], r.z],
              ],
              section.soldOut ? "#16203e" : isHovered || i % 2 ? rowColors[1] : rowColors[0],
            );
            fillPoly(
              [
                [sg * a, section.y[1], r.z],
                [sg * (a + 0.86), section.y[1], r.z],
                [sg * (a + 0.86), section.y[1], 0],
                [sg * a, section.y[1], 0],
              ],
              "#0a1430",
            );
          });
        } else {
          rows.forEach((r, i) =>
            fillPoly(
              [
                ...arcPoints(r.radius, section.angle[0], section.angle[1], r.z, STEPS),
                ...arcPoints(
                  r.radius + (i === rows.length - 1 ? 0.86 : 0.9),
                  section.angle[1],
                  section.angle[0],
                  r.z,
                  STEPS,
                ),
              ],
              section.soldOut
                ? i % 2
                  ? "#18223f"
                  : "#141d38"
                : isHovered
                  ? rowColors[1]
                  : i % 2
                    ? rowColors[1]
                    : rowColors[0],
            ),
          );
          fillPoly(
            [
              ...arcPoints(lastRow.radius + 0.86, section.angle[0], section.angle[1], lastRow.z, STEPS),
              ...arcPoints(lastRow.radius + 0.86, section.angle[1], section.angle[0], 0, STEPS),
            ],
            "#0a1533",
          );
        }
        // seats
        const color = section.categoryInfo.color;
        const seatsByState = {
          available: [],
          sold: [],
          restricted: [],
          accessible: [],
        };
        for (const r of rows) {
          for (const e of r.seats) {
            const p = project(e.x, e.y, e.z + 0.1);
            e.screenX = p[0];
            e.screenY = p[1];
            e.pixelsPerMetre = p[2];
            if (p[0] > -20 && p[0] < width + 20 && p[1] > -20 && p[1] < height + 20) {
              seatsByState[e.state].push(e);
            }
          }
        }
        const traceDots = (L, m) => {
          ctx.beginPath();
          for (const e of L) {
            const r = m * e.pixelsPerMetre;
            ctx.moveTo(e.screenX + r, e.screenY);
            ctx.arc(e.screenX, e.screenY, r, 0, 6.2832);
          }
        };
        ctx.globalAlpha = isDimmed ? 0.4 : 1;
        ctx.fillStyle = section.soldOut ? "rgba(140,155,195,.22)" : "rgba(5,10,30,.5)";
        traceDots(seatsByState.sold, scale > 24 ? 0.13 : 0.2);
        ctx.fill();
        ctx.fillStyle = color;
        traceDots(seatsByState.available, 0.225);
        ctx.fill();
        // Zoomed in: restricted = half-filled ring, accessible = square with a wheelchair. Shape as well as colour.
        if (scale > 15) {
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(1, scale * 0.045);
          traceDots(seatsByState.restricted, 0.2);
          ctx.stroke();
          ctx.beginPath();
          for (const e of seatsByState.restricted) {
            const r = 0.2 * e.pixelsPerMetre;
            ctx.moveTo(e.screenX, e.screenY + r);
            ctx.arc(e.screenX, e.screenY, r, 1.5708, 4.7124);
            ctx.closePath();
          }
          ctx.fill();
          for (const e of seatsByState.accessible) {
            const r = 0.235 * e.pixelsPerMetre;
            ctx.fillStyle = color;
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(e.screenX - r, e.screenY - r, 2 * r, 2 * r, r * 0.4);
            } else {
              ctx.rect(e.screenX - r, e.screenY - r, 2 * r, 2 * r);
            }
            ctx.fill();
            if (r > 5) {
              ctx.strokeStyle = "#0a1a4a";
              ctx.lineWidth = r * 0.2;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.arc(e.screenX - r * 0.08, e.screenY + r * 0.28, r * 0.38, -0.3, 4.2);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(e.screenX - r * 0.05, e.screenY - r * 0.3);
              ctx.lineTo(e.screenX, e.screenY + r * 0.12);
              ctx.lineTo(e.screenX + r * 0.38, e.screenY + r * 0.12);
              ctx.lineTo(e.screenX + r * 0.52, e.screenY + r * 0.55);
              ctx.stroke();
              ctx.fillStyle = "#0a1a4a";
              ctx.beginPath();
              ctx.arc(e.screenX - r * 0.08, e.screenY - r * 0.62, r * 0.17, 0, 7);
              ctx.fill();
            }
          }
        } else {
          ctx.globalAlpha = isDimmed ? 0.25 : 0.55;
          traceDots(seatsByState.restricted, 0.2);
          ctx.fill();
          ctx.globalAlpha = isDimmed ? 0.4 : 1;
          traceDots(seatsByState.accessible, 0.225);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (isActive && scale > 20) {
          ctx.fillStyle = "rgba(215,226,255,.85)";
          ctx.font = "600 " + clamp(scale * 0.33, 10, 14) + "px Archivo, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          for (const r of rows) {
            const a = r.seats[0];
            const b = r.seats[r.seats.length - 1];
            const a2 = r.seats[1];
            const m = 1.35;
            const p = project(a.x + (a.x - a2.x) * m, a.y + (a.y - a2.y) * m, r.z);
            ctx.fillText(r.row, p[0], p[1]);
            const b2 = r.seats[r.seats.length - 2];
            const q2 = project(b.x + (b.x - b2.x) * m, b.y + (b.y - b2.y) * m, r.z);
            ctx.fillText(r.row, q2[0], q2[1]);
          }
        }
        if (isHovered) {
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 2 * ratio;
          ctx.stroke(floorPath);
          ctx.restore();
        }
      }
      // groups
      // A group is one capsule over its seats: amber when selected, pale when hovered, outlined when it does not fit.
      const drawCapsule = (g, fill, stroke, showNumbers) => {
        if (!g || !g.seats.length) {
          return;
        }
        const r = 0.3 * g.seats[0].pixelsPerMetre;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const line = () => {
          ctx.beginPath();
          g.seats.forEach((e, i) => (i ? ctx.lineTo(e.screenX, e.screenY) : ctx.moveTo(e.screenX, e.screenY)));
          if (g.seats.length === 1) {
            ctx.lineTo(g.seats[0].screenX + 0.01, g.seats[0].screenY);
          }
        };
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(r * 2 + 4, 13);
        line();
        ctx.stroke();
        ctx.strokeStyle = fill;
        ctx.lineWidth = Math.max(r * 2, 9);
        line();
        ctx.stroke();
        if (showNumbers && r > 8) {
          ctx.fillStyle = "#1a1200";
          ctx.font = "700 " + Math.min(14, r * 1.05) + "px Archivo, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          g.seats.forEach((e) => ctx.fillText(e.number, e.screenX, e.screenY + 0.5));
        }
      };
      if (this.selection && this.selection.pit) {
        const p = project(this.selection.x, this.selection.y, 0.1);
        ctx.fillStyle = "rgba(255,178,36,.3)";
        ctx.beginPath();
        ctx.arc(p[0], p[1], Math.max(16, 1.5 * p[2]), 0, 7);
        ctx.fill();
        ctx.fillStyle = AMBER;
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 9, 0, 7);
        ctx.fill();
        ctx.stroke();
      } else if (this.selection) {
        drawCapsule(this.selection, AMBER, "#fff", true);
      }
      if (this.selection) {
        const a = project(this.selection.x, this.selection.y, this.selection.z + 0.3);
        const b = project(-STAGE_X, 0, 1.5);
        const d = project(STAGE_X, 0, 1.5);
        if (this.selection.y > 3) {
          ctx.globalCompositeOperation = "lighter";
          gradient = ctx.createLinearGradient(a[0], a[1], (b[0] + d[0]) / 2, b[1]);
          gradient.addColorStop(0, "rgba(255,170,30,.34)");
          gradient.addColorStop(1, "rgba(255,170,30,.05)");
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(d[0], d[1]);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
        }
      }
      const ghost = this.ghost;
      if (ghost && ghost.group && (!this.selection || ghost.group.key !== this.selection.key)) {
        drawCapsule(
          ghost.group,
          ghost.failedSeat ? "rgba(255,178,36,.25)" : "rgba(255,214,140,.92)",
          ghost.failedSeat ? "rgba(255,178,36,.9)" : "#fff",
        );
        const e = ghost.failedSeat || ghost.group.seats[(ghost.group.size - 1) >> 1];
        const t1 = ghost.failedSeat
          ? this.groupSize + " koltuk yan yana sığmıyor"
          : "Sıra " +
            ghost.group.row.row +
            ", koltuk " +
            (ghost.group.size > 1
              ? ghost.group.seats[0].number + "–" + ghost.group.seats[ghost.group.size - 1].number
              : ghost.group.seats[0].number);
        const t2 = ghost.failedSeat
          ? "En yakını: Sıra " +
            ghost.group.row.row +
            (ghost.group.section !== ghost.failedSeat.sectionRef ? ", " + ghost.group.section.name : "")
          : formatPrice(ghost.group.total) + (ghost.group.visibleShare < 95 ? " · Kısıtlı görüş" : "");
        ctx.font = "600 14px Archivo, sans-serif";
        const W = Math.max(ctx.measureText(t1).width, ctx.measureText(t2).width) + 28;
        const X = clamp(e.screenX - W / 2, this.insets.left + 10, width - this.insets.right - W - 10);
        const Y = e.screenY - scale * 0.5 - 66 < 8 ? e.screenY + scale * 0.5 + 10 : e.screenY - scale * 0.5 - 62;
        ctx.fillStyle = "#fff";
        ctx.shadowColor = "rgba(0,0,0,.4)";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(X, Y, W, 54, 12);
        } else {
          ctx.rect(X, Y, W, 54);
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#0b1020";
        ctx.fillText(t1, X + 14, Y + 23);
        ctx.font = "500 13px Archivo, sans-serif";
        ctx.fillStyle = "#4a5168";
        ctx.fillText(t2, X + 14, Y + 42);
      }
      // section labels
      const labelOpacity = 1 - zoom;
      const narrow = width - this.insets.left - this.insets.right < 700;
      // Label rectangles are kept for sectionAt(): a click on a label opens its section.
      this.labelBoxes = [];
      const drawLabel = (id, cx, cy, cz, name, price, col, off) => {
        const p = project(cx, cy, cz);
        ctx.globalAlpha = labelOpacity;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const f1 = narrow ? 12 : 16;
        const f2 = narrow ? 10 : 14;
        ctx.font = "800 " + f1 + "px Archivo, sans-serif";
        const w1 = ctx.measureText(name).width;
        ctx.font = "600 " + f2 + "px Archivo, sans-serif";
        const w2 = ctx.measureText(price).width;
        const W = Math.max(w1, w2) + (narrow ? 7 : 24);
        const H = narrow ? 29 : 46;
        if (labelOpacity > 0.5) {
          this.labelBoxes.push([id, p[0] - W / 2, p[1] - H / 2, W, H]);
        }
        ctx.fillStyle = off ? "rgba(20,28,54,.9)" : "rgba(4,9,28,.88)";
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(p[0] - W / 2, p[1] - H / 2, W, H, narrow ? 7 : 12);
        } else {
          ctx.rect(p[0] - W / 2, p[1] - H / 2, W, H);
        }
        ctx.fill();
        ctx.strokeStyle = off ? "rgba(150,165,200,.3)" : col;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = off ? "#9aa6c6" : "#fff";
        ctx.font = "800 " + f1 + "px Archivo, sans-serif";
        ctx.fillText(name, p[0], p[1] - H * 0.2);
        ctx.fillStyle = off ? "#9aa6c6" : col;
        ctx.font = "600 " + f2 + "px Archivo, sans-serif";
        ctx.fillText(price, p[0], p[1] + H * 0.22);
        ctx.globalAlpha = 1;
      };
      if (labelOpacity > 0) {
        for (const section of geometry.sections) {
          let cx;
          let cy;
          if (section.shape === "rect") {
            cx = (section.x[0] + section.x[1]) / 2;
            cy = -1.5;
          } else {
            const a = (section.angle[0] + section.angle[1]) / 2 / DEG;
            const r = (section.rows[0].radius + section.rows[section.rows.length - 1].radius) / 2 + 0.4;
            cx = Math.sin(a) * r;
            cy = Math.cos(a) * r;
          }
          drawLabel(
            section.id,
            cx,
            cy,
            section.bounds.z,
            section.shape === "rect" ? (narrow ? (section.id === "L" ? "Sol" : "Sağ") : section.name) : section.id,
            section.soldOut ? "Tükendi" : formatPrice(section.price),
            section.categoryInfo.color,
            section.soldOut,
          );
        }
        drawLabel("P", 0, 6.4, 0, "Ayakta", formatPrice(pit.price), "#A9CBFF");
      }
    }
    destroy() {
      this.dead = true;
      cancelAnimationFrame(this.raf);
      this.ro.disconnect();
    }
  }

  return {
    // data
    geometry,
    sectionsById,
    allSeats,
    // logic, no DOM needed
    lineOfSight,
    describeView,
    fitGroup,
    groupAt,
    allGroups,
    nearestGroup,
    standingGroup,
    recommend,
    stepSideways,
    stepRow,
    moveGroup,
    placeLabel,
    compareList,
    compareDifferences,
    priceBreakdown,
    journeyCamera,
    formatPrice,
    // drawing
    loadImages,
    whenReady,
    prefersReducedMotion,
    SeatView,
    MapView,
    drawPlan,
  };
}

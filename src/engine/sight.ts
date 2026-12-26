import { DEG, clamp, lerp } from './math'
import type { Blocker, Box, LineOfSight, LinkedGeometry, Place, Rating, View } from './types'

export type Point = [number, number, number]

/** Everything that can stand between an eye and the stage. */
export function createBlockers({ towers, desk, screens }: LinkedGeometry): Blocker[] {
  return [
    ...towers.map((t) => ({ x: t.x, y: t.y, z: t.z, name: 'tower' })),
    { x: desk.x, y: desk.y, z: desk.console, name: 'desk' },
    { x: desk.x, y: desk.y, z: desk.crew, name: 'desk' },
    { x: desk.x, y: desk.y, z: desk.canopy, name: 'desk' },
    ...screens.map((s): Blocker => ({
      x: s.x,
      y: [s.y - 0.15, s.y + 0.15],
      z: s.z,
      name: 'screen-' + s.id,
    })),
  ]
}

/** Does the straight line from -> to pass through the box? (slab test on each axis) */
export function segmentHitsBox(from: Point, to: Point, box: Box): boolean {
  let enter = 0
  let exit = 0.999
  for (const [start, end, range] of [
    [from[0], to[0], box.x],
    [from[1], to[1], box.y],
    [from[2], to[2], box.z],
  ] as const) {
    const delta = end - start
    if (Math.abs(delta) < 1e-6) {
      if (start < range[0] || start > range[1]) return false
      continue
    }
    let t0 = (range[0] - start) / delta
    let t1 = (range[1] - start) / delta
    if (t0 > t1) [t0, t1] = [t1, t0]
    enter = Math.max(enter, t0)
    exit = Math.min(exit, t1)
    if (enter > exit) return false
  }
  return true
}

/**
 * A seat or group with this view is rated "Kısıtlı": part of the stage is hidden, or it is seen
 * from more than 78 degrees to the side.
 */
export const isRestrictedView = (visibleShare: number, angle: number) =>
  visibleShare < 95 || angle > 78

/** Degrees from straight ahead, measured to the singer's spot, 2.5 m behind the stage edge. */
export const azimuthOf = (x: number, y: number) => Math.atan2(x, y + 2.5) * DEG // + = right side

/** Room for every seat and a scroll journey. */
export const VIEW_CACHE_CAP = 4000

export function createSight(geometry: LinkedGeometry) {
  const blockers = createBlockers(geometry)

  /**
   * What an eye position sees.
   * stageShare: percent of 36 points on the stage that are free (6 across x 3 heights x 2 depths).
   * mainBlocker: what hides most of the hidden points. screens: percent of each side screen that is free.
   */
  function lineOfSight(eye: Point): LineOfSight {
    const hiddenBy: Record<string, number> = {}
    let points = 0
    let free = 0
    for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) {
      for (const z of [1.7, 2.6, 3.4]) {
        for (const y of [-2.5, -6]) {
          points++
          const blocker = blockers.find((box) => segmentHitsBox(eye, [x, y, z], box))
          if (blocker) hiddenBy[blocker.name] = (hiddenBy[blocker.name] || 0) + 1
          else free++
        }
      }
    }
    const mainBlocker = Object.keys(hiddenBy).sort((a, b) => hiddenBy[b]! - hiddenBy[a]!)[0] || null

    const screens = {} as LineOfSight['screens']
    for (const screen of geometry.screens) {
      // Behind the screen, or at more than 76 degrees to it: the picture cannot be read.
      const centreX = (screen.x[0] + screen.x[1]) / 2
      const angle = Math.abs(Math.atan2(centreX - eye[0], eye[1] - screen.y)) * DEG
      if (eye[1] <= screen.y + 0.6 || angle > 76) {
        screens[screen.id] = 0
        continue
      }
      let visible = 0
      let samples = 0
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 6; j++) {
          samples++
          const target: Point = [
            lerp(screen.x[0], screen.x[1], (i + 0.5) / 7),
            screen.y,
            lerp(screen.z[0], screen.z[1], (j + 0.5) / 6),
          ]
          const blocked = blockers.some(
            (box) => box.name !== 'screen-' + screen.id && segmentHitsBox(eye, target, box),
          )
          if (!blocked) visible++
        }
      }
      screens[screen.id] = Math.round((visible / samples) * 100)
    }
    return { mainBlocker, screens, stageShare: Math.round((free / points) * 100) }
  }

  // Least recently used first: a Map keeps the order of insertion.
  const viewCache = new Map<string, View>()

  /**
   * The view in words. Returns three chips (distance, angle, sight), a rating, and the score
   * that the suggestions sort by. Seats bring their visibleShare; the standing area has none,
   * so it is computed.
   */
  function describeView(place: Place): View {
    // Every input, unrounded (ADR-15). A missing visibleShare joins as ''.
    const cacheKey = [place.x, place.y, place.eye, place.visibleShare].join()
    const cached = viewCache.get(cacheKey)
    if (cached) {
      viewCache.delete(cacheKey)
      viewCache.set(cacheKey, cached)
      return cached
    }

    // Measured to a point 2.5 m behind the stage edge, where the singer stands.
    const distance = Math.hypot(place.x, place.y + 2.5)
    const azimuth = azimuthOf(place.x, place.y) // 0 = straight on
    const angle = Math.abs(azimuth)
    const sight = lineOfSight([place.x, place.y, place.eye])
    const visibleShare = place.visibleShare == null ? sight.stageShare : place.visibleShare
    const right = azimuth > 0

    // Chip 1: distance
    const distanceText =
      distance < 13
        ? 'Sahnenin dibinde'
        : distance < 24
          ? 'Sahneye yakın'
          : distance < 32
            ? 'Orta mesafe'
            : 'Uzaktan, geniş açı'

    // Chip 2: angle
    let angleText: string
    if (angle < 11) angleText = 'Tam karşıdan'
    else if (angle < 33) angleText = right ? 'Hafif sağdan' : 'Hafif soldan'
    else if (angle < 62) angleText = right ? 'Sağ çaprazdan' : 'Sol çaprazdan'
    else angleText = right ? 'Tam sağ yandan' : 'Tam sol yandan'

    // Chip 3: what is in the way, otherwise how much of the side screens can be seen
    const { left: leftScreen, right: rightScreen } = sight.screens
    const blocked = visibleShare < 98
    let sightText: string
    if (blocked) {
      if (sight.mainBlocker === 'desk') sightText = 'Ses masası önünde'
      else if (sight.mainBlocker === 'tower') sightText = 'Kule sahneyi kesiyor'
      else if (sight.mainBlocker && sight.mainBlocker.startsWith('screen'))
        sightText = 'Ekran sahneyi kapatıyor'
      else sightText = 'Sahne kısmen kapalı'
    } else if (leftScreen >= 92 && rightScreen >= 92) sightText = 'Ekranlar net'
    else if (!leftScreen && !rightScreen) sightText = 'Ekranlar görünmüyor'
    else if (leftScreen < 92 && rightScreen < 92)
      sightText = !leftScreen
        ? 'Yalnız sağ ekran'
        : !rightScreen
          ? 'Yalnız sol ekran'
          : 'Ekranlar kısmen'
    else if (leftScreen < 92)
      sightText = leftScreen < 8 ? 'Sol ekran görünmüyor' : 'Sol ekran kısmen'
    else sightText = rightScreen < 8 ? 'Sağ ekran görünmüyor' : 'Sağ ekran kısmen'

    // Rating
    let rating: Rating = 'İyi'
    if (isRestrictedView(visibleShare, angle)) rating = 'Kısıtlı'
    else if (angle < 30 && distance < 33 && visibleShare >= 98) rating = 'Mükemmel'

    // Score, used only to rank the suggestions: near, central, unblocked, both screens, a little height.
    const score =
      1 -
      clamp((distance - 15) / 30, 0, 1) * 0.55 -
      Math.pow(clamp(angle / 85, 0, 1), 1.4) * 0.5 -
      ((100 - visibleShare) / 100) * 1.6 -
      (Math.min(leftScreen, rightScreen) < 90 ? 0.05 : 0) +
      clamp((place.eye - 1.7) / 3, 0, 1) * 0.08

    const view: View = {
      distance,
      azimuth,
      visibleShare,
      chips: [
        { key: 'distance', text: distanceText },
        { key: 'angle', text: angleText },
        { key: 'sight', text: sightText, warn: blocked },
      ],
      rating,
      score,
      blockedBy: blocked ? sight.mainBlocker : null,
      screens: sight.screens,
    }
    if (viewCache.size >= VIEW_CACHE_CAP) viewCache.delete(viewCache.keys().next().value!)
    viewCache.set(cacheKey, view)
    return view
  }

  return { blockers, lineOfSight, describeView, cachedViews: () => viewCache.size }
}

export type Sight = ReturnType<typeof createSight>

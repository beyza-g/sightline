// Who is in the picture: the cut-out people of the 2D view, as faces that turn to the camera. They
// are sorted for every camera, the furthest first, so their soft edges blend as on a 2D canvas.
import type { LinkedGeometry, StandingPerson, SeatedPerson } from '@/engine'
import { CROWD_SPRITES } from '@/engine/images'
import { clamp, createRandom } from '@/engine/math'
import type { Vec3 } from '@/engine/render/project3d'
import { viewLens, type ViewCamera } from '@/engine/render/shot'
import { LAMP_NEAR, placeViewLamps } from '@/engine/render/view'

/** One face. Sizes are in metres around its anchor, which is the top of the head for a person. */
export interface Sprite {
  x: number
  y: number
  z: number
  depth: number
  left: number
  right: number
  top: number
  bottom: number
  /** The cell of the crowd sheet; -1 = a lamp, -2 = a phone. */
  cell: number
  flip: boolean
  /** 0 = sharp, 1 and 2 = more and more out of focus. */
  blur: number
  /** 0 = in the light of the stage, 1 = in the dark. */
  shade: number
  /** Brightness of this person. */
  tone: number
  /** Metres from the anchor down to the feet, or 0 without a body. */
  body: number
}

/** The 36 points of lineOfSight are in these 12 places; the lowest of them is at 1.7 m. */
export const STAGE_POINTS = [-9, -5.4, -1.8, 1.8, 5.4, 9].flatMap((x) =>
  [-2.5, -6].map((y) => [x, y] as const),
)
export const LOWEST_POINT = 1.7
const HEADROOM = 0.02 // metres between a head and the line to the stage
const SIDE_FADE = 0.35 // metres beside the line over which a head comes back up

const SOFT = 2.8 // as in viewCrowd.ts, in metres
const SOFTEST = 1.5
const PHONES = 47
const LAMP = 0.6
/** The crew at the desk, as in 2D: x, y and the cut-out. */
const CREW = [
  [-1.7, 12.6, 7],
  [0.15, 12.8, 0],
  [1.75, 12.5, 6],
] as const
const CREW_DOWN = 0.06 // metres from the top of the crew area to their heads
const PHONE = 0.2

/** The cells of the crowd sheet in metres around the top of the head. */
const CELLS = CROWD_SPRITES.map(({ w, h, headX, headY, ppm }) => ({
  left: headX / ppm,
  right: (w - headX) / ppm,
  top: headY / ppm,
  bottom: (h - headY) / ppm,
}))

const ramp = (from: number, to: number, value: number) => clamp((value - from) / (to - from), 0, 1)

export function createCrowd(crowd: (StandingPerson | SeatedPerson)[], geometry: LinkedGeometry) {
  // Its own stream: ADR-6 fixes the order of the scene's.
  const random = createRandom(53)
  const crew = CREW.map(([x, y, sprite]): SeatedPerson => ({
    x,
    y,
    z: geometry.desk.crew[1] - CREW_DOWN,
    sprite,
    flip: x > 0,
    seated: true,
  }))
  const people = [...crowd, ...crew].map((person, i) => {
    const fromStage = Math.hypot(person.x, person.y)
    return {
      person,
      size: 0.93 + random() * 0.14,
      tone: 0.6 + random() * 0.55,
      shade: ramp(6, 23, fromStage),
      phone: i % PHONES === 5,
    }
  })
  const lamps = placeViewLamps(geometry)

  /** Everyone and every lamp in the picture, the furthest first. */
  return function visibleSprites(cam: ViewCamera, width: number, height: number): Sprite[] {
    const lens = viewLens(width, height, cam)
    const { forwardX, forwardY, rightX, rightY, focal, horizonY } = lens
    const depthOf = (x: number, y: number) => (x - cam.x) * forwardX + (y - cam.y) * forwardY
    const sideOf = (x: number, y: number) => (x - cam.x) * rightX + (y - cam.y) * rightY
    const stage = STAGE_POINTS.map(([x, y]) => {
      const depth = depthOf(x, y)
      return { depth, side: sideOf(x, y) / depth, rise: (LOWEST_POINT - cam.eye) / depth }
    })
    const nearLimit = cam.nearLimit || 0.62
    const sprites: Sprite[] = []

    /**
     * How far a head must go down so that it hides no point of the stage that the seat could see.
     * It fades out beside each point, so nobody jumps while the camera moves.
     */
    const lower = (side: number, depth: number, half: number, top: number) => {
      let drop = 0
      for (const point of stage) {
        if (point.depth <= depth) continue
        const over = top - (cam.eye + point.rise * depth) + HEADROOM
        if (over <= drop) continue
        const beside = Math.abs(side - point.side * depth) - half
        drop = Math.max(drop, over * (1 - ramp(0, SIDE_FADE, beside)))
      }
      return drop
    }

    for (const { person, size, tone, shade, phone } of people) {
      const { x, y, seated } = person
      const depth = depthOf(x, y)
      if (depth < nearLimit) continue
      const side = sideOf(x, y)
      const scale = focal / depth
      if (Math.abs(side) * scale > width / 2 + scale * 0.6) continue
      if (horizonY - (person.z + 0.4 - cam.eye) * scale > height) continue
      if (!seated && Math.hypot(side, depth) < 0.75) continue
      const cell = CELLS[person.sprite]!
      const [near, far] = person.flip ? [cell.right, cell.left] : [cell.left, cell.right]
      const [left, right, top] = [near * size, far * size, cell.top * size]
      const z = person.z - lower(side, depth, Math.max(left, right), person.z + top)
      sprites.push({
        x,
        y,
        z,
        depth,
        left,
        right,
        top,
        bottom: cell.bottom * size,
        cell: person.sprite,
        flip: person.flip,
        blur: depth < SOFTEST ? 2 : depth < SOFT ? 1 : 0,
        // Near the camera nobody is lit from the front.
        shade: Math.max(shade, 1 - ramp(3, 10, depth)),
        tone,
        body: seated ? 0 : z,
      })
      if (phone && depth > 4) {
        const hand = person.flip ? -0.24 : 0.24
        sprites.push(
          createLight(-2, [x + hand * rightX, y + hand * rightY, z - 0.16], depth - 0.01, PHONE),
        )
      }
    }
    for (const lamp of lamps) {
      const depth = depthOf(lamp[0], lamp[1])
      // A lamp near the camera would be a blot of light.
      if (depth > LAMP_NEAR) sprites.push(createLight(-1, lamp, depth, LAMP))
    }
    return sprites.sort((a, b) => b.depth - a.depth)
  }
}

function createLight(cell: number, [x, y, z]: Vec3, depth: number, reach: number): Sprite {
  const sides = { left: reach, right: reach, top: reach, bottom: reach }
  return { x, y, z, depth, ...sides, cell, flip: false, blur: 0, shade: 0, tone: 1, body: 0 }
}

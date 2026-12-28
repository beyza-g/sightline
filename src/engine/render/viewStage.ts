// The stage in the seat view: LED wall, ceiling, floor, light, haze and the band.
import type { LinkedGeometry } from '../types'
import { RISER, placeBand } from './band'
import { LED_HEIGHT, LED_WIDTH, drawLed } from './led'
import { VIEW } from './palette'
import { makeCanvas, type Images } from '../images'
import { clamp, lerp } from '../math'
import { NEAR, type Vec2, type Vec3 } from './project3d'
import type { Shot } from './shot'
import { drawBeam, type BeamColor, type StageArt } from './stageArt'

/** The regions of stage-textures.webp: [x, y, width, height]. */
export const STAGE_TEXTURES = {
  ceiling: [2, 2, 1196, 296],
  roofBeam: [2, 312, 1196, 66],
  roofSide: [2, 312, 500, 66],
  hangingLights: [2, 392, 1196, 96],
} as const

/** Down to the stage: [x of the lamp, x where it lands, half width there, colour, strength]. */
const STAGE_BEAMS: [from: number, to: number, half: number, color: BeamColor, alpha: number][] = [
  [-10, -4.6, 1.5, 'blue', 1],
  [-7.6, -9.4, 1.2, 'cyan', 0.75],
  [-5.4, -2.2, 1.3, 'amber', 0.95],
  [-3, -6.4, 1.3, 'magenta', 1],
  [-0.8, 0.4, 1.4, 'key', 0.8],
  [1.6, 3.4, 1.3, 'amber', 0.95],
  [3.8, 7, 1.3, 'blue', 1],
  [5.6, 1.6, 1.2, 'cyan', 0.85],
  [7.8, 9.6, 1.2, 'cyan', 0.75],
  [10, 5.2, 1.5, 'magenta', 1],
]
/** Out over the audience: [x of the lamp, x, y and z of the far end, half width there, colour, strength]. */
const SKY_BEAMS: [
  from: number,
  x: number,
  y: number,
  z: number,
  half: number,
  color: BeamColor,
  alpha: number,
][] = [
  [-10.6, -25, 5, 22, 1.7, 'amber', 1],
  [-9.4, -15, 6, 25, 1.5, 'blue', 0.7],
  [-6, -8, 7, 25, 1.4, 'magenta', 0.5],
  [-2.4, -2.8, 7, 25, 1.3, 'blue', 0.45],
  [2.4, 2.8, 7, 25, 1.3, 'cyan', 0.45],
  [6, 8, 7, 25, 1.4, 'blue', 0.5],
  [9.4, 15, 6, 25, 1.5, 'cyan', 0.6],
  [10.6, 25, 5, 22, 1.7, 'amber', 1],
]
const LED_TOP = 10

/**
 * The ten stage beams stand in one row. From the side they are behind each other and their light
 * would add up to a white bar, so each gets weaker as the row closes up. `rightX` is the share of
 * the row's width that the camera sees: 1 from the front, 0 edge-on. Only the two side sections
 * (up to 0.22) lie below the range; every other seat (from 0.38) sees the full light.
 */
export const rowStrength = (rightX: number) =>
  lerp(0.26, 1, clamp((Math.abs(rightX) - 0.22) / 0.15, 0, 1))

export function createStage(geometry: LinkedGeometry, images: Images, art: StageArt) {
  const [left, right] = geometry.stage.x
  const floorZ = geometry.stage.z as number
  const band = placeBand(geometry)
  /** The LED wall while it plays. The still one is art.led(). */
  let playing: HTMLCanvasElement | undefined
  let playingPhase = 0

  function ledPicture(phase: number) {
    if (phase % 1 === 0) return art.led()
    playing ??= makeCanvas(LED_WIDTH, LED_HEIGHT)
    // The picture stands still while the camera moves, so it is not drawn again.
    if (phase !== playingPhase) drawLed(playing.getContext('2d')!, phase)
    playingPhase = phase
    return playing
  }

  /** The night around the stage takes its light: blue from the wall, warm from the lamps. */
  function drawSpill(shot: Shot) {
    const { ctx } = shot
    ctx.globalCompositeOperation = 'lighter'
    shot.drawGlow(art.spill(), [0, -6, 6], 21, 0.72)
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawBox(shot: Shot, phase: number) {
    const { ctx, cam, project, fillPoly, drawTexturedQuad, tracePath } = shot
    const side = (x: number) => {
      const a = project([x, -9, 5])
      const b = project([x, 0, 5])
      const light = ctx.createLinearGradient(a[0], 0, b[0], 0)
      VIEW.stageSide.forEach((color, i) => light.addColorStop(i, color))
      fillPoly(
        [
          [x, -9, floorZ],
          [x, 0, floorZ],
          [x, 0, 11],
          [x, -9, 11],
        ],
        light,
      )
    }
    if (cam.x > left) side(left)
    if (cam.x < right) side(right)
    drawTexturedQuad(
      ledPicture(phase),
      0,
      0,
      LED_WIDTH,
      LED_HEIGHT,
      [left, -9, LED_TOP],
      [right, -9, LED_TOP],
      [right, -9, floorZ],
      [left, -9, floorZ],
      12,
      3,
    )
    fillPoly(
      [
        [left, -9, LED_TOP],
        [right, -9, LED_TOP],
        [right, -9, 11],
        [left, -9, 11],
      ],
      VIEW.stageHeader,
    )
    drawTexturedQuad(
      images.loaded.stage,
      ...STAGE_TEXTURES.ceiling,
      [left, 0, 11],
      [right, 0, 11],
      [right, -9, 11],
      [left, -9, 11],
      10,
      4,
    )
    // The floor: the wall is mirrored at the back, the key light makes a warm pool in the middle.
    const back = project([0, -9, floorZ])[1]
    const front = project([0, 0, floorZ])[1]
    const floor: Vec3[] = [
      [left, -10, floorZ],
      [right, -10, floorZ],
      [right, 0, floorZ],
      [left, 0, floorZ],
    ]
    if (tracePath(floor)) {
      const light = ctx.createLinearGradient(0, back, 0, Math.max(front, back + 2))
      VIEW.stageFloor.forEach((color, i) =>
        light.addColorStop(i / (VIEW.stageFloor.length - 1), color),
      )
      ctx.fillStyle = light
      ctx.fill()
      ctx.save()
      ctx.clip()
      ctx.globalCompositeOperation = 'lighter'
      const depth = Math.max(0.05, (front - back) / Math.max(1, shot.focal / shot.aimDistance) / 9)
      shot.drawGlow(art.key(), [0, -4, floorZ], 8.5, Math.min(1, depth * 0.9))
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'screen'
    drawTexturedQuad(
      images.loaded.stage,
      ...STAGE_TEXTURES.hangingLights,
      [-8.6, -5, 10.6],
      [8.6, -5, 10.6],
      [8.6, -5, 9.1],
      [-8.6, -5, 9.1],
      8,
      1,
    )
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawBeams(shot: Shot) {
    const { ctx, toCamera, toScreen, pixelsAt } = shot
    const cast = (from: Vec3, to: Vec3, half: number, color: BeamColor, alpha: number) => {
      const a = toCamera(from)
      const b = toCamera(to)
      if (a[1] < NEAR || b[1] < 1.5) return
      ctx.globalAlpha = alpha
      drawBeam(ctx, art.beam(color), toScreen(a), toScreen(b), pixelsAt(b[1]) * half)
    }
    ctx.globalCompositeOperation = 'lighter'
    for (const [from, x, y, z, half, color, alpha] of SKY_BEAMS) {
      cast([from, -0.8, 11], [x, y, z], half, color, alpha)
    }
    const strength = rowStrength(shot.rightX)
    for (const [from, to, half, color, alpha] of STAGE_BEAMS) {
      cast([from, -1, 10.7], [to, -6, floorZ - 0.6], half, color, alpha * strength)
    }
    ctx.globalAlpha = 1
    for (const [from] of STAGE_BEAMS) shot.drawGlow(art.lamp(), [from, -1, 10.7], 0.75)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Haze over the stage: in front of the wall and the beams, but behind the band. */
  function drawHaze(shot: Shot) {
    const { ctx } = shot
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.3
    shot.drawGlow(art.coolHaze(), [-3.5, -5, 6.6], 13, 0.46)
    ctx.globalAlpha = 0.26
    shot.drawGlow(art.coolHaze(), [5, -4, 8.2], 12, 0.42)
    ctx.globalAlpha = 0.6
    shot.drawGlow(art.warmHaze(), [0.5, -6, 2.6], 11.5, 0.2)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawBand(shot: Shot) {
    const { ctx, cam, toCamera, toScreen, pixelsAt, depthOf, fillPoly } = shot
    const [x0, x1] = RISER.x
    const top = floorZ + RISER.height
    const y0 = RISER.y - RISER.depth
    const [front, side, plate] = VIEW.riser
    const face = (a: Vec2, b: Vec2, fill: string) =>
      fillPoly(
        [
          [...a, floorZ],
          [...b, floorZ],
          [...b, top],
          [...a, top],
        ],
        fill,
      )
    if (cam.x < x0) face([x0, y0], [x0, RISER.y], side)
    if (cam.x > x1) face([x1, y0], [x1, RISER.y], side)
    face([x0, RISER.y], [x1, RISER.y], front)
    if (cam.eye > top) {
      fillPoly(
        [
          [x0, y0, top],
          [x1, y0, top],
          [x1, RISER.y, top],
          [x0, RISER.y, top],
        ],
        plate,
      )
    }
    const draw = art.band()
    if (!draw) return
    for (const member of [...band].sort((a, b) => depthOf(b.x, b.y) - depthOf(a.x, a.y))) {
      const at = toCamera([member.x, member.y, member.z])
      if (at[1] < NEAR) continue
      draw(ctx, member.role, ...toScreen(at), pixelsAt(at[1]))
    }
    // Low fog around their feet.
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.6
    shot.drawGlow(art.warmHaze(), [-1.5, -2.2, floorZ + 0.35], 9.5, 0.1)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    for (const x of [-8.2, -2.9, 2.9, 8.2]) {
      fillPoly(
        [
          [x - 0.45, -0.5, floorZ],
          [x + 0.45, -0.5, floorZ],
          [x + 0.38, -0.7, floorZ + 0.38],
          [x - 0.38, -0.7, floorZ + 0.38],
        ],
        VIEW.monitor,
      )
    }
    if (cam.y > 0) {
      fillPoly(
        [
          [left, 0, 0],
          [right, 0, 0],
          [right, 0, floorZ],
          [left, 0, floorZ],
        ],
        VIEW.stageBase,
      )
      fillPoly(
        [
          [left, 0, floorZ - 0.07],
          [right, 0, floorZ - 0.07],
          [right, 0, floorZ],
          [left, 0, floorZ],
        ],
        VIEW.stageEdge,
      )
    }
    for (const [x, visible] of [
      [left, cam.x < left],
      [right, cam.x > right],
    ] as const) {
      if (!visible) continue
      fillPoly(
        [
          [x, -10, 0],
          [x, 0, 0],
          [x, 0, floorZ],
          [x, -10, floorZ],
        ],
        VIEW.stageBase,
      )
    }
  }

  return {
    drawSpill,
    draw(shot: Shot, phase: number) {
      drawBox(shot, phase)
      drawBeams(shot)
      drawHaze(shot)
      drawBand(shot)
    },
    /** The light in the air in front of everything: the glow of the side screens. */
    drawAir(shot: Shot) {
      const { ctx, cam } = shot
      ctx.globalCompositeOperation = 'lighter'
      for (const screen of geometry.screens) {
        if (cam.y <= screen.y + 0.05) continue
        const [x0, x1] = screen.x
        const [z0, z1] = screen.z
        shot.drawGlow(art.screenSpill(), [(x0 + x1) / 2, screen.y, (z0 + z1) / 2], 7)
      }
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

// One picture of the seat view: a canvas, a camera, and what goes through it.
import { createProjector, type Vec3 } from './project3d'

export interface ViewCamera {
  x: number
  y: number
  eye: number
  nearLimit?: number
  /** The height at the singer, in metres, that is at this share of the picture's height. */
  level?: { z: number; at: number }
  /** The picture sits lower by this share of its height. */
  drop?: number
  /** 0 to 1: how far the foot of the hills fades into the ground. Only for a camera in the air. */
  softHorizon?: number
  /**
   * Half the width that must be in the picture, at one metre in front of the eye (stageReach). The
   * lens gets wider for it, never narrower.
   */
  reach?: number
  /** The part of the canvas that the stage has to be in, in its pixels. Default: all of it. */
  frame?: { left: number; width: number; height: number }
}

/** The feet of the singer stay above this part of the picture. */
const LOWEST_FEET = 0.95

/** The drop for a look up by `tilt`: less where the band already stands near the lower edge. */
export function dropFor(
  tilt: number,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: ViewCamera,
) {
  if (!tilt) return 0
  const feet = createShot(ctx, width, height, cam).project([0, -2.5, 1.5])[1]
  return Math.max(0, Math.min(tilt, LOWEST_FEET - feet / (cam.frame?.height ?? height)))
}

export function createShot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: ViewCamera,
) {
  // It always looks at the singer. It turns left and right but never tilts, so vertical lines stay vertical.
  // The horizon moves instead: a higher eye sees the stage lower in the frame.
  const aimX = 0
  const aimY = -2.5
  const aimDistance = Math.hypot(aimX - cam.x, aimY - cam.y)
  const forwardX = (aimX - cam.x) / aimDistance
  const forwardY = (aimY - cam.y) / aimDistance
  const rightX = -forwardY
  const rightY = forwardX
  // Fixed lens: a far seat shows a small stage, as it would in life. Slightly wider on narrow boxes.
  const frame = cam.frame ?? { left: 0, width, height }
  const lens = 1.13 * (frame.width / frame.height < 1.25 ? 0.86 : 1)
  const widest = cam.reach ? frame.width / 2 / cam.reach : Infinity
  /** The height that the lens is made for: things of a fixed size in the picture go by it. */
  const lensHeight = Math.min(frame.height, widest / lens)
  const focal = lensHeight * lens
  const centreX = frame.left + frame.width / 2
  const { z, at } = cam.level ?? { z: 4.3, at: 0.41 }
  const horizonY = frame.height * (at + (cam.drop ?? 0)) + (focal * (z - cam.eye)) / aimDistance
  const projector = createProjector(ctx, {
    x: cam.x,
    y: cam.y,
    eye: cam.eye,
    forwardX,
    forwardY,
    rightX,
    rightY,
    focal,
    horizonY,
    centreX,
  })
  const { toCamera, tracePath } = projector
  return {
    ...projector,
    ctx,
    width,
    height,
    cam,
    aimDistance,
    forwardX,
    forwardY,
    rightX,
    rightY,
    focal,
    horizonY,
    centreX,
    lensHeight,
    /** Canvas pixels per metre at a given depth. */
    pixelsAt: (d: number) => focal / d,
    /** Depth of a floor point, used for sorting. */
    depthOf: (a: number, b: number) => toCamera([a, b, 0])[1],
    fillPoly(points: Vec3[], fill: string | CanvasGradient) {
      if (!tracePath(points)) return
      ctx.fillStyle = fill
      ctx.fill()
    },
    /** A round light around a world point, `reach` metres wide to each side. */
    drawGlow(glow: HTMLCanvasElement, point: Vec3, reach: number, squash = 1) {
      const at = toCamera(point)
      if (at[1] < 1) return
      const [x, y] = projector.toScreen(at)
      const r = (focal / at[1]) * reach
      ctx.drawImage(glow, x - r, y - r * squash, 2 * r, 2 * r * squash)
    },
  }
}

export type Shot = ReturnType<typeof createShot>

/** Things that can cover each other: [depth, draw]. */
export type DepthItem = [depth: number, draw: () => void]

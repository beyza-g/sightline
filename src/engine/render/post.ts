import { makeCanvas } from '../images'
import { createRandom } from '../math'
import { POST } from './palette'

const GRAIN_SIZE = 256 // px
const GRAIN_CELL = 128
const GRAIN_LEVELS = 6
const GRAIN_SEED = 11 // its own stream: ADR-6 fixes the order of the scene's
const BLOOM_SIZE = 256 // px, the longer side
const BLOOM_STEPS = 4 // sizes: 1, 1/2, 1/4, 1/8

/** The empty border of a bloom image, as a share of its side, so the glow can leave the picture. */
export const BLOOM_PAD = 0.16

/** Transparent black and white specks. Drawn once, by level, so it needs few colour changes. */
function makeGrain() {
  const random = createRandom(GRAIN_SEED)
  const canvas = makeCanvas(GRAIN_SIZE, GRAIN_SIZE)
  const ctx = canvas.getContext('2d')!
  const specks: [x: number, y: number][][] = Array.from({ length: GRAIN_LEVELS }, () => [])
  for (let y = 0; y < GRAIN_SIZE; y++) {
    for (let x = 0; x < GRAIN_SIZE; x++) specks[Math.floor(random() * GRAIN_LEVELS)]!.push([x, y])
  }
  specks.forEach((points, level) => {
    const value = (level / (GRAIN_LEVELS - 1)) * 2 - 1 // -1 black, 1 white
    ctx.fillStyle = value < 0 ? '#000' : '#fff'
    ctx.globalAlpha = Math.abs(value) * POST.grain
    for (const [x, y] of points) ctx.fillRect(x, y, 1, 1)
  })
  return canvas
}

/**
 * The bloom of one picture, to be added over it (spec §5). The picture is multiplied by itself until
 * only its lights are left, then blurred by scaling it down and up. Only the stage and the LED
 * pictures get one, so nothing else can glow. They do not change, so each bloom is made once.
 */
export function makeBloom(source: HTMLCanvasElement) {
  const fit = BLOOM_SIZE / Math.max(source.width, source.height)
  const width = Math.round(source.width * fit)
  const height = Math.round(source.height * fit)
  const buffers = Array.from({ length: BLOOM_STEPS }, (_, i) => makeCanvas(width >> i, height >> i))
  const lights = buffers[0]!
  const ctx = lights.getContext('2d')!
  const inner = 1 - 2 * BLOOM_PAD
  ctx.drawImage(source, width * BLOOM_PAD, height * BLOOM_PAD, width * inner, height * inner)
  // The 4th power leaves half of the spec's threshold (0.85) and 6% of a mid tone (0.5).
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(lights, 0, 0)
  ctx.drawImage(lights, 0, 0)

  const copy = (from: HTMLCanvasElement, to: HTMLCanvasElement) => {
    const target = to.getContext('2d')!
    target.globalCompositeOperation = 'copy'
    target.drawImage(from, 0, 0, to.width, to.height)
  }
  for (let i = 1; i < BLOOM_STEPS; i++) copy(buffers[i - 1]!, buffers[i]!)
  for (let i = BLOOM_STEPS - 1; i > 0; i--) copy(buffers[i]!, buffers[i - 1]!)
  return lights
}

/** Vignette and grain of one canvas. Labels and the selection are drawn after them. */
export function createFinish() {
  let grain: HTMLCanvasElement | undefined
  let overlay: HTMLCanvasElement | undefined

  /** Both are still, so they are one image, made again only when the canvas changes its size. */
  function makeOverlay(width: number, height: number) {
    const canvas = makeCanvas(width, height)
    const ctx = canvas.getContext('2d')!
    const x = width / 2
    const y = height / 2
    const corner = Math.hypot(x, y)
    const vignette = ctx.createRadialGradient(x, y, corner * 0.5, x, y, corner)
    vignette.addColorStop(0, POST.vignette[0])
    vignette.addColorStop(1, POST.vignette[1])
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, width, height)
    grain ??= makeGrain()
    // Each cell copies another part of the tile. Repeating the tile itself shows as a grid of squares.
    const random = createRandom(GRAIN_SEED)
    const offset = () => Math.floor(random() * (GRAIN_SIZE - GRAIN_CELL + 1))
    for (let top = 0; top < height; top += GRAIN_CELL) {
      for (let left = 0; left < width; left += GRAIN_CELL) {
        const from = [offset(), offset()] as const
        ctx.drawImage(grain, ...from, GRAIN_CELL, GRAIN_CELL, left, top, GRAIN_CELL, GRAIN_CELL)
      }
    }
    return canvas
  }

  /** In device pixels. */
  const finish = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (overlay?.width !== width || overlay.height !== height) overlay = makeOverlay(width, height)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(overlay, 0, 0)
    ctx.restore()
  }
  return Object.assign(finish, { prepare: () => (grain ??= makeGrain()) })
}

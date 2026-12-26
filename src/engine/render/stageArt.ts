// The still pictures that the seat view and the map copy into their frames. Each is drawn once, when
// a frame first needs it.
import { makeCanvas, type Images } from '../images'
import { createRandom } from '../math'
import { createBand } from './band'
import { drawScreenFeed, makeLedStill } from './led'
import { LIGHT } from './palette'

export type BeamColor = keyof typeof LIGHT.beams

const BEAM_WIDTH = 96 // px
const BEAM_LENGTH = 384
const HAZE_WIDTH = 320
const HAZE_HEIGHT = 200

/** Smooth noise between 0 and 1, in three sizes. */
function createNoise(seed: number) {
  const SIDE = 64
  const random = createRandom(seed)
  const grid = Array.from({ length: SIDE * SIDE }, random)
  const at = (x: number, y: number) => grid[(y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]!
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const layer = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [smooth(x - i), smooth(y - j)]
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u
    return top * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  return (x: number, y: number) =>
    layer(x, y) * 0.55 + layer(x * 2.1 + 9, y * 2.1) * 0.3 + layer(x * 4.3, y * 4.3 + 5) * 0.15
}

/** One picture from a function of the pixel. It returns the opacity, and may change the colour. */
function makePicture(
  width: number,
  height: number,
  rgb: readonly number[],
  pixel: (x: number, y: number) => [alpha: number, white?: number],
) {
  const canvas = makeCanvas(width, height)
  const ctx = canvas.getContext('2d')!
  const picture = ctx.createImageData(width, height)
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const [alpha, white = 0] = pixel(x, y)
      for (let c = 0; c < 3; c++) picture.data[i + c] = rgb[c]! + (255 - rgb[c]!) * white
      picture.data[i + 3] = Math.max(0, Math.min(1, alpha)) * 255
    }
  }
  ctx.putImageData(picture, 0, 0)
  return canvas
}

/** A cone of light, from the lamp at the top. The haze in the air makes it uneven. */
function makeBeam(rgb: readonly number[], seed: number) {
  const noise = createNoise(seed)
  return makePicture(BEAM_WIDTH, BEAM_LENGTH, rgb, (x, y) => {
    const t = (y + 0.5) / BEAM_LENGTH
    const half = (0.03 + 0.4 * t) * BEAM_WIDTH
    const across = (x + 0.5 - BEAM_WIDTH / 2) / half
    const edge = Math.exp(-2.6 * across * across)
    const fade = Math.pow(1 - t, 1.1) * Math.min(1, t * 40)
    const haze = 0.45 + 1.15 * noise(x / 22, y / 44)
    return [edge * fade * haze, 0.5 * Math.pow(1 - t, 7)]
  })
}

/** A bank of haze that fades out on every side. */
function makeHaze(rgb: readonly number[], seed: number) {
  const noise = createNoise(seed)
  return makePicture(HAZE_WIDTH, HAZE_HEIGHT, rgb, (x, y) => {
    const u = (x + 0.5) / (HAZE_WIDTH / 2) - 1
    const v = (y + 0.5) / (HAZE_HEIGHT / 2) - 1
    const r = Math.hypot(u, v)
    const envelope = r < 1 ? Math.pow(1 - r * r, 1.5) : 0
    return [envelope * Math.max(0, noise(x / 23, y / 25) * 2.3 - 0.55)]
  })
}

/** A round light, from its middle to its edge. */
export function makeGlow(colors: readonly string[], size: number) {
  const canvas = makeCanvas(size, size)
  const ctx = canvas.getContext('2d')!
  const middle = size / 2
  const glow = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle)
  colors.forEach((color, i) => glow.addColorStop(i / (colors.length - 1), color))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  return canvas
}

function once<T>(make: () => T) {
  let value: T | undefined
  return () => (value ??= make())
}

/** Shared by the seat view and the map, so that both show the same stage. */
export function createStageArt({ loaded }: Images) {
  const beams = {} as Record<BeamColor, HTMLCanvasElement>
  return {
    band: once(() => loaded.band && createBand(loaded.band)),
    led: once(makeLedStill),
    feed: once(() => drawScreenFeed(loaded.band)),
    beam: (color: BeamColor) => (beams[color] ??= makeBeam(LIGHT.beams[color], 3)),
    coolHaze: once(() => makeHaze(LIGHT.coolHaze, 5)),
    warmHaze: once(() => makeHaze(LIGHT.warmHaze, 17)),
    lamp: once(() => makeGlow(LIGHT.lamp, 64)),
    practical: once(() => makeGlow(LIGHT.practical, 64)),
    phone: once(() => makeGlow(LIGHT.phone, 32)),
    key: once(() => makeGlow(LIGHT.key, 128)),
    spill: once(() => makeGlow(LIGHT.spill, 256)),
    screenSpill: once(() => makeGlow(LIGHT.screenSpill, 128)),
  }
}

export type StageArt = ReturnType<typeof createStageArt>

/** Lays a beam picture between two canvas points. `half` = half of its width at the far end. */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  beam: HTMLCanvasElement,
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
  half: number,
) {
  ctx.save()
  ctx.translate(ax, ay)
  ctx.rotate(Math.atan2(by - ay, bx - ax) - Math.PI / 2)
  ctx.scale((half * 2.4) / BEAM_WIDTH, Math.hypot(bx - ax, by - ay) / BEAM_LENGTH)
  ctx.drawImage(beam, -BEAM_WIDTH / 2, 0)
  ctx.restore()
}

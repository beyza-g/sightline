// What the LED wall and the two side screens show. Drawn by code, so there is no video file.
import { makeCanvas } from '../images'
import { clamp, lerp } from '../math'
import { BAND_CELLS } from './band'
import { createNoiseField } from './noise'
import { LED } from './palette'

export const LED_WIDTH = 640
export const LED_HEIGHT = 247
const FIELD_WIDTH = 96 // px; the fields are soft, so they are made small and enlarged
const FIELD_HEIGHT = 37
const FIELD_SIZE = 27 // px of a typical field
const DRIFT = 0.4 // how far the fields move in one loop, in fields

const noise = createNoiseField(41)
const columns = Float64Array.from({ length: FIELD_WIDTH }, (_, x) => x / FIELD_SIZE)
const rows = Float64Array.from({ length: FIELD_HEIGHT }, (_, y) => y / FIELD_SIZE)
const layer = () => new Float64Array(FIELD_WIDTH * FIELD_HEIGHT)
const [lifts, cools, warms] = [layer(), layer(), layer()]
const between = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}
let fields: HTMLCanvasElement | undefined

/** Soft areas of colour without a middle or a direction, so that nothing leads the eye off the band. */
function drawFields(phase: number) {
  fields ??= makeCanvas(FIELD_WIDTH, FIELD_HEIGHT)
  const ctx = fields.getContext('2d')!
  const picture = ctx.createImageData(FIELD_WIDTH, FIELD_HEIGHT)
  // Each layer of noise moves on its own small circle, so the loop closes without a jump.
  const a = 2 * Math.PI * phase
  const [dx, dy] = [Math.cos(a) * DRIFT, Math.sin(a) * DRIFT]
  noise(
    columns.map((u) => u + dx),
    rows.map((v) => v + dy),
    lifts,
  )
  noise(
    columns.map((u) => u * 0.8 - dy + 20),
    rows.map((v) => v + dx + 7),
    cools,
  )
  noise(
    columns.map((u) => u * 0.7 + dy + 41),
    rows.map((v) => v * 0.9 - dx + 30),
    warms,
  )
  const { deep, blue, cyan, magenta } = LED.fields
  for (let n = 0, i = 0; n < lifts.length; n++, i += 4) {
    const lift = between(0.15, 0.85, lifts[n]!)
    const cool = between(0.4, 0.85, cools[n]!) * 0.55
    const warm = between(0.5, 0.85, warms[n]!) * 0.4
    for (let c = 0; c < 3; c++) {
      let value = lerp(deep[c]!, blue[c]!, lift)
      value = lerp(value, cyan[c]!, cool)
      picture.data[i + c] = lerp(value, magenta[c]!, warm)
    }
    picture.data[i + 3] = 255
  }
  ctx.putImageData(picture, 0, 0)
  return fields
}

/** The lamps of an LED panel: a dark line between every row and every column. */
function drawPixelGrid(ctx: CanvasRenderingContext2D, w: number, h: number, pitch: number) {
  ctx.fillStyle = LED.grid
  for (let y = 0; y < h; y += pitch) ctx.fillRect(0, y, w, 1)
  for (let x = 0; x < w; x += pitch) ctx.fillRect(x, 0, 1, h)
}

/**
 * The visual on the wall behind the band: slow colour fields, darker than the key light on the
 * stage. `phase` runs from 0 to 1, and 1 is the same picture as 0, so it loops, and can stop there.
 */
export function drawLed(ctx: CanvasRenderingContext2D, phase: number) {
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(drawFields(phase), 0, 0, LED_WIDTH, LED_HEIGHT)
  drawPixelGrid(ctx, LED_WIDTH, LED_HEIGHT, 4)
}

/** The wall as it stands when nothing moves. */
export function makeLedStill() {
  const canvas = makeCanvas(LED_WIDTH, LED_HEIGHT)
  drawLed(canvas.getContext('2d')!, 0)
  return canvas
}

/** The live picture on both side screens: a close crop of the lead singer in front of the wall. */
export function drawScreenFeed(band: CanvasImageSource | undefined) {
  const [w, h] = [620, 660]
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  // A part of the wall, in its own shape.
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(drawFields(0), 30, 0, FIELD_HEIGHT * (w / h), FIELD_HEIGHT, 0, 0, w, h)
  if (band) {
    // Head, microphone and shoulders.
    const { x, y } = BAND_CELLS.singer
    ctx.shadowColor = LED.feedRim
    ctx.shadowBlur = 16
    ctx.drawImage(band, x + 22, y, 244, 236, -8, 62, 636, 615)
    ctx.shadowBlur = 0
  }
  drawPixelGrid(ctx, w, h, 5)
  return canvas
}

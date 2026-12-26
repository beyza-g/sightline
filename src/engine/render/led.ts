// What the LED wall and the two side screens show. Drawn by code, so there is no video file.
import { makeCanvas } from '../images'
import { BAND_CELLS } from './band'
import { LED, withAlpha } from './palette'

export const LED_WIDTH = 640
export const LED_HEIGHT = 247
const TURN = 2 * Math.PI
const RAYS = 7

/**
 * The visual on the wall behind the band: slow rays, drifting colour and rings of light. `phase`
 * runs from 0 to 1, and 1 is the same picture as 0, so it loops, and it can stop there.
 */
export function drawLed(ctx: CanvasRenderingContext2D, phase: number) {
  const [w, h] = [LED_WIDTH, LED_HEIGHT]
  const x = w / 2
  const y = h * 0.56
  const fillGlow = (cx: number, cy: number, r: number, colors: readonly string[]) => {
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    colors.forEach((color, i) => glow.addColorStop(i / (colors.length - 1), color))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
  }
  ctx.globalCompositeOperation = 'source-over'
  fillGlow(x, y, w * 0.58, LED.wall)

  ctx.globalCompositeOperation = 'lighter'
  LED.drift.forEach((rgb, i) => {
    const a = TURN * (phase + i / LED.drift.length)
    const cx = x + Math.cos(a) * w * 0.33
    const cy = h * 0.5 + Math.sin(a * 2) * h * 0.3
    fillGlow(cx, cy, w * 0.24, [withAlpha(rgb, 0.3), withAlpha(rgb, 0.09), withAlpha(rgb, 0)])
  })

  // One turn of the loop moves every ray to the place of the next one of its kind.
  const reach = w * 0.62
  for (let i = 0; i < RAYS * 2; i++) {
    const wide = i % 2 === 0
    const a = ((i / 2 + phase) / RAYS) * TURN
    const spread = wide ? 0.085 : 0.03
    const ray = ctx.createRadialGradient(x, y, h * 0.08, x, y, reach)
    // Nothing in the middle, where all of them meet.
    ray.addColorStop(0, withAlpha(LED.ray, 0))
    ray.addColorStop(0.16, withAlpha(LED.ray, wide ? 0.26 : 0.42))
    ray.addColorStop(1, withAlpha(LED.ray, 0))
    ctx.fillStyle = ray
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a - spread) * reach, y + Math.sin(a - spread) * reach)
    ctx.lineTo(x + Math.cos(a + spread) * reach, y + Math.sin(a + spread) * reach)
    ctx.fill()
  }
  for (let i = 0; i < 3; i++) {
    const age = (phase + i / 3) % 1
    ctx.strokeStyle = withAlpha(LED.ray, 0.2 * Math.sin(Math.PI * age))
    ctx.lineWidth = 2 + age * 7
    ctx.beginPath()
    ctx.arc(x, y, h * 0.16 + age * w * 0.42, 0, TURN)
    ctx.stroke()
  }
  // Screen and not lighter: the core stays round and soft, and never clips to a white disc.
  ctx.globalCompositeOperation = 'screen'
  fillGlow(x, y, h * 0.6, LED.core)

  // The rows of the LED panels, and the seams between them.
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = LED.line
  for (let row = 0; row < h; row += 4) ctx.fillRect(0, row, w, 1)
  for (let column = 64; column < w; column += 64) ctx.fillRect(column, 0, 1, h)
}

/** The wall as it stands when nothing moves. */
export function makeLedStill() {
  const canvas = makeCanvas(LED_WIDTH, LED_HEIGHT)
  drawLed(canvas.getContext('2d')!, 0)
  return canvas
}

/** The live picture on both side screens: a close crop of the lead singer on a blue wall of light. */
export function drawScreenFeed(band: CanvasImageSource | undefined) {
  const [w, h] = [620, 660]
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.36, 10, w * 0.5, h * 0.42, w * 0.86)
  LED.feed.forEach((color, i) => glow.addColorStop(i / (LED.feed.length - 1), color))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'lighter'
  for (const [from, to, rgb] of LED.feedBeams) {
    const light = ctx.createLinearGradient(from * w, 0, to * w, h * 0.9)
    light.addColorStop(0, withAlpha(rgb, 0.5))
    light.addColorStop(1, withAlpha(rgb, 0))
    ctx.fillStyle = light
    ctx.beginPath()
    ctx.moveTo(from * w - 8, 0)
    ctx.lineTo(from * w + 8, 0)
    ctx.lineTo(to * w + 95, h)
    ctx.lineTo(to * w - 95, h)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  if (band) {
    // Head, microphone and shoulders.
    const { x, y } = BAND_CELLS.singer
    ctx.imageSmoothingQuality = 'high'
    ctx.shadowColor = LED.feedRim
    ctx.shadowBlur = 16
    ctx.drawImage(band, x + 22, y, 244, 236, -8, 62, 636, 615)
    ctx.shadowBlur = 0
  }
  ctx.fillStyle = LED.feedLine
  for (let row = 0; row < h; row += 5) ctx.fillRect(0, row, w, 1.6)
  for (let column = 62; column < w; column += 62) ctx.fillRect(column, 0, 1, h)
  return canvas
}

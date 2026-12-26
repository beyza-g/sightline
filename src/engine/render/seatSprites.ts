import { makeCanvas } from '../images'
import { CATEGORY_COLORS, MAP } from './palette'

/** Accessible seats have their own upright sign, see map.ts. */
export type SeatKind = 'available' | 'restricted' | 'sold'

/** Half of the sprite's side, in metres: the seat and its shadow. */
export const SPRITE_REACH = 0.3

const SIZES = [32, 64, 128]

/** One seat from above, facing up: pan, back at the bottom, shadow. In metres around the seat. */
function drawSeat(kind: SeatKind, color: string, size: number) {
  const canvas = makeCanvas(size, size)
  const ctx = canvas.getContext('2d')!
  ctx.translate(size / 2, size / 2)
  ctx.scale(size / 2 / SPRITE_REACH, size / 2 / SPRITE_REACH)

  const box = (x: number, y: number, w: number, h: number, radius: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
  }
  const shade = (top: number, bottom: number, from: string, to: string) => {
    const gradient = ctx.createLinearGradient(0, top, 0, bottom)
    gradient.addColorStop(0, from)
    gradient.addColorStop(1, to)
    ctx.fillStyle = gradient
    ctx.fill()
  }
  const shadow = (top: number, height: number) => {
    ctx.save()
    ctx.shadowColor = MAP.seatShadow
    ctx.shadowBlur = size * 0.07
    ctx.shadowOffsetY = size * 0.03
    ctx.fillStyle = MAP.seatShadow
    box(-0.21, top, 0.42, height, 0.07)
    ctx.fill()
    ctx.restore()
  }

  if (kind === 'sold') {
    // Folded up: only a narrow bar is left, with a pale edge.
    shadow(0.02, 0.17)
    box(-0.19, 0.02, 0.38, 0.17, 0.05)
    ctx.fillStyle = MAP.seatSold
    ctx.fill()
    ctx.strokeStyle = MAP.seatSoldEdge
    ctx.lineWidth = 0.035
    ctx.stroke()
    return canvas
  }

  shadow(-0.22, 0.46)
  if (kind === 'available') {
    box(-0.2, -0.23, 0.4, 0.33, 0.08)
    ctx.fillStyle = color
    ctx.fill()
    shade(-0.23, 0.1, 'rgba(255,255,255,.16)', 'rgba(8,13,25,.2)')
  } else {
    // Restricted view keeps v1's half-filled ring, now as the pan.
    ctx.beginPath()
    ctx.arc(0, -0.06, 0.16, 0, 2 * Math.PI)
    ctx.fillStyle = MAP.seatSeam
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 0.045
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -0.06, 0.16, Math.PI / 2, 1.5 * Math.PI)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  // The back, with a lit top edge.
  box(-0.23, 0.13, 0.46, 0.12, 0.05)
  ctx.fillStyle = color
  ctx.fill()
  shade(0.13, 0.25, 'rgba(255,255,255,.3)', 'rgba(8,13,25,.34)')
  return canvas
}

/** Sprites by kind, category and size, drawn on first use. */
export function createSeatSprites() {
  const cache = new Map<string, HTMLCanvasElement>()
  /** `pixels` is the side on the canvas, in device pixels. */
  return (kind: SeatKind, category: string, pixels: number) => {
    const size = SIZES.find((s) => s >= pixels) ?? SIZES[SIZES.length - 1]!
    const key = `${kind}-${kind === 'sold' ? '' : category}-${size}`
    let sprite = cache.get(key)
    if (!sprite) {
      sprite = drawSeat(kind, CATEGORY_COLORS[category]!, size)
      cache.set(key, sprite)
    }
    return sprite
  }
}

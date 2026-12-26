// The people in the seat view, lit from the stage.
import { CROWD_SPRITES, makeCanvas, makeMips, type Images } from '../images'
import type { createScene } from '../scene'
import { VIEW } from './palette'
import type { Shot } from './shot'

type Crowd = ReturnType<typeof createScene>['crowd']
type Sheet = HTMLImageElement | HTMLCanvasElement

/** Metres. Heads nearer than this are out of focus, the nearest ones more so. */
const SOFT = 2.8
const SOFTEST = 1.5
/** Metres from the stage at which the light on a head drops. */
const LIT = 9
const HALF_LIT = 19
/** One person in this many holds up a phone. */
const PHONES = 47

/** Just enough of a person to draw their head. The sound desk crew have no position. */
export interface Head {
  depth: number
  x: number
  y: number
  /** Pixels per metre. */
  scale: number
  sprite: number
  flip: boolean
  /** 0 = in the light of the stage, 2 = in the dark. */
  shade: number
  standing?: boolean
  phone?: boolean
}

export function createCrowd({ loaded }: Images, crowd: Crowd) {
  let sheets: { shades: Sheet[][]; near: Sheet[] } | undefined

  /** The sheet in the light of each distance, so that a frame needs no blending per head. */
  function makeSheets() {
    const { heads, near } = loaded
    const shades = VIEW.crowdShade.map((color) => {
      if (!heads) return []
      const canvas = makeCanvas(heads.width, heads.height)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(heads, 0, 0)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = color
      ctx.fillRect(0, 0, heads.width, heads.height)
      return makeMips(canvas)
    })
    return { shades, near: near ? makeMips(near) : [] }
  }

  /** Everyone in the picture, the furthest first. */
  function visibleHeads(shot: Shot): Head[] {
    const { cam, width, height, focal, horizonY, forwardX, forwardY, rightX, rightY } = shot
    const heads: Head[] = []
    crowd.forEach((c, i) => {
      const a = c.x - cam.x
      const b = c.y - cam.y
      const depth = a * forwardX + b * forwardY
      if (depth < (cam.nearLimit || 0.62)) return
      const r = a * rightX + b * rightY
      const scale = focal / depth
      const x = width / 2 + r * scale
      if (x < -scale * 0.6 || x > width + scale * 0.6) return
      const y = horizonY - (c.z - cam.eye) * scale
      if (y > height + 4) return
      if (!c.seated) {
        if (Math.hypot(a, b) < 0.75) return
        if (depth < 1.7 && Math.abs(r) < 0.42 && c.z > cam.eye - 0.02) return
      }
      const fromStage = Math.hypot(c.x, c.y)
      heads.push({
        depth,
        x,
        y,
        scale,
        sprite: c.sprite,
        flip: c.flip,
        shade: Math.max(
          fromStage < LIT ? 0 : fromStage < HALF_LIT ? 1 : 2,
          depth < 4 ? 2 : depth < 8 ? 1 : 0,
        ),
        standing: !c.seated,
        phone: i % PHONES === 5 && depth > 4,
      })
    })
    return heads.sort((a, b) => b.depth - a.depth)
  }

  function drawHead({ ctx, horizonY, focal, cam }: Shot, head: Head, phoneGlow: HTMLCanvasElement) {
    sheets ??= makeSheets()
    const m = CROWD_SPRITES[head.sprite]!
    const s = head.scale / m.ppm
    let mips = sheets.shades[head.shade]!
    let level = 0
    let k = 1
    if (head.depth < SOFT && sheets.near.length) {
      mips = sheets.near
      level = head.depth < SOFTEST ? 2 : 0
      k = 0.5
    } else {
      for (let q = s; q < 0.62 && level < mips.length - 1; q *= 2) level++
    }
    const sheet = mips[level]
    if (!sheet) return
    k /= 1 << level
    // Standing people near the camera get a dark body under the cut-out.
    if (head.standing && head.depth < 15) {
      const top = head.y + (m.h - m.headY) * s - head.scale * 0.12
      const bottom = horizonY + (focal * cam.eye) / head.depth
      if (bottom > top) {
        ctx.fillStyle = VIEW.body
        ctx.fillRect(head.x - head.scale * 0.2, top, head.scale * 0.4, bottom - top)
      }
    }
    ctx.save()
    ctx.translate(head.x, head.y)
    if (head.flip) ctx.scale(-1, 1)
    ctx.drawImage(
      sheet,
      m.x * k,
      m.y * k,
      m.w * k,
      m.h * k,
      -m.headX * s,
      -m.headY * s,
      m.w * s,
      m.h * s,
    )
    ctx.restore()
    if (head.phone) {
      const x = head.x + head.scale * (head.flip ? -0.24 : 0.24)
      const y = head.y - head.scale * 0.16
      const glow = head.scale * 0.2
      ctx.drawImage(phoneGlow, x - glow, y - glow, 2 * glow, 2 * glow)
      ctx.fillStyle = VIEW.phone
      ctx.fillRect(
        x - head.scale * 0.022,
        y - head.scale * 0.035,
        head.scale * 0.044,
        head.scale * 0.07,
      )
    }
  }

  return { visibleHeads, drawHead }
}

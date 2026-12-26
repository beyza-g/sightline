// The still pictures of the map. Each is drawn once, and only copied in a frame.
import { makeCanvas, type Images } from '../images'
import { MAP } from './palette'
import { makeBloom } from './post'
import type { StageSprites } from './stageSprites'

export const BLOOM_STRENGTH = 0.5

/** A round light, from its middle to its edge. */
function makeGlow(colors: readonly string[], size: number) {
  const canvas = makeCanvas(size, size)
  const ctx = canvas.getContext('2d')!
  const middle = size / 2
  const glow = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle)
  colors.forEach((color, i) => glow.addColorStop(i / (colors.length - 1), color))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  return canvas
}

/** The light in the air over the stage, with the bloom of the lit floor in it. */
function makeStageGlow() {
  const canvas = makeGlow(MAP.stageGlow, 256)
  const ctx = canvas.getContext('2d')!
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = BLOOM_STRENGTH
  ctx.drawImage(makeBloom(makeGlow(MAP.stageFloor, 128)), 28, 60, 200, 120)
  return canvas
}

/** A tree from above: a clump of leaves, lighter on the side of the stage. */
function makeTree([shade, light]: readonly [string, string], variant: number) {
  const canvas = makeCanvas(64, 64)
  const ctx = canvas.getContext('2d')!
  const clump = (color: string, lift: number, size: number) => {
    ctx.fillStyle = color
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + variant
      const r = 21 * Math.sqrt(i / 11)
      ctx.beginPath()
      ctx.arc(32 + Math.sin(a) * r, 32 + Math.cos(a) * r - lift, size, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  clump(shade, 0, 10)
  clump(light, 2.5, 5)
  return canvas
}

/** The stage photo in the light of v2: LED blue with a warm middle. */
function gradeBackdrop(photo: CanvasImageSource) {
  const canvas = makeCanvas(598, 229)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(photo, 2, 2, 1196, 457, 0, 0, 598, 229)
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = MAP.ledTint
  ctx.fillRect(0, 0, 598, 229)
  ctx.globalCompositeOperation = 'screen'
  for (const x of [70, 528]) {
    const haze = ctx.createRadialGradient(x, 150, 0, x, 150, 170)
    MAP.haze.forEach((color, i) => haze.addColorStop(i, color))
    ctx.fillStyle = haze
    ctx.fillRect(0, 0, 598, 229)
  }
  const key = ctx.createRadialGradient(299, 130, 0, 299, 130, 230)
  MAP.ledKey.forEach((color, i) => key.addColorStop(i / 2, color))
  ctx.fillStyle = key
  ctx.fillRect(0, 0, 598, 229)
  return canvas
}

export function createMapArt(images: Images, sprites: StageSprites) {
  const wall = images.loaded.stage && gradeBackdrop(images.loaded.stage)
  const feed = sprites.getScreenFeed()
  return {
    trees: MAP.trees.map(makeTree),
    lamp: makeGlow(MAP.lamp, 64),
    stageGlow: makeStageGlow(),
    wall,
    wallBloom: wall && makeBloom(wall),
    feed,
    feedBloom: feed && makeBloom(feed),
  }
}

export type MapArt = ReturnType<typeof createMapArt>

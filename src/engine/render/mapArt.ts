// The still pictures of the map. Each is drawn once, and only copied in a frame.
import { makeCanvas, type Images } from '../images'
import { createRandom } from '../math'
import { MAP, withAlpha } from './palette'
import { makeBloom } from './post'
import type { StageSprites } from './stageSprites'

export const BLOOM_STRENGTH = 0.5
const TREE_SIZE = 128 // px
const TREE_SEED = 21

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

/**
 * Foliage from above. Every lobe fades out to nothing, so a tree has no outline, and neighbours
 * melt into one dark mass.
 */
function makeTree([shade, light]: readonly [string, string], variant: number) {
  const canvas = makeCanvas(TREE_SIZE, TREE_SIZE)
  const ctx = canvas.getContext('2d')!
  const random = createRandom(TREE_SEED + variant)
  const lobes = (rgb: string, alpha: number, count: number, spread: number, size: number) => {
    for (let i = 0; i < count; i++) {
      const a = random() * 2 * Math.PI
      const r = spread * Math.sqrt(random())
      const reach = size * (0.7 + random() * 0.6)
      const x = TREE_SIZE / 2 + Math.sin(a) * r
      const y = TREE_SIZE / 2 + Math.cos(a) * r
      const lobe = ctx.createRadialGradient(x, y, 0, x, y, reach)
      lobe.addColorStop(0, withAlpha(rgb, alpha))
      lobe.addColorStop(0.5, withAlpha(rgb, alpha * 0.45))
      lobe.addColorStop(1, withAlpha(rgb, 0))
      ctx.fillStyle = lobe
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2)
    }
  }
  // Within the picture: spread + 1.3 × size is at most half of its side.
  lobes(shade, 0.19, 12, 26, 28)
  lobes(light, 0.1, 9, 24, 14)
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

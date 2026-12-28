import { makeCanvas, type Images } from '../images'
import { DEG, clamp, createRandom, lerp } from '../math'
import type { createScene } from '../scene'
import type { LinkedGeometry } from '../types'
import { VIEW, withAlpha } from './palette'
import { createFinish } from './post'
import type { Vec3 } from './project3d'
import { createShot, type DepthItem, type Shot, type ViewCamera } from './shot'
import type { StageArt } from './stageArt'
import { createCrowd } from './viewCrowd'
import { drawLines } from './viewLines'
import { createStage } from './viewStage'
import { createStructures } from './viewStructures'

export type { ViewCamera } from './shot'

export interface ViewDeps {
  geometry: LinkedGeometry
  crowd: ReturnType<typeof createScene>['crowd']
  images: Images
  art: StageArt
}

export interface ViewFrame {
  /** Of the outline drawing. */
  lineOpacity: number
  blockedBy: string | null | undefined
  /** Of the picture on the LED wall, 0 to 1. Default: the still picture. */
  phase?: number
  /**
   * Keeps what stands behind and in front of the stage, for frames in which only the LED wall moves.
   * Empty it when the camera or the size changes.
   */
  layers?: ViewLayers
}

export class ViewLayers {
  behind: HTMLCanvasElement | null = null
  front: HTMLCanvasElement | null = null
  clear() {
    this.behind = this.front = null
  }
}

const TOWN_LIGHTS = 34
export const LAMP_NEAR = 16 // metres
export const HILL_SIZE = [1600, 397] as const

const random = createRandom(29)
/** The lights of the town on the hills: a share of the photo, and a size. */
export const HILL_LIGHTS = Array.from({ length: TOWN_LIGHTS }, () => ({
  x: random(),
  y: 0.62 + random() * 0.3,
  size: 0.6 + random(),
}))

/** Lamps on the edges of the terraces: the front corners, and along the top. */
export function placeViewLamps({ sections }: LinkedGeometry) {
  return sections.flatMap((section): Vec3[] => {
    if (section.shape === 'rect') return []
    const first = section.rows[0]!
    const last = section.rows[section.rows.length - 1]!
    const at = (share: number, radius: number, z: number): Vec3 => {
      const a = lerp(section.angle![0], section.angle![1], share) / DEG
      return [Math.sin(a) * radius, Math.cos(a) * radius, z]
    }
    return [
      at(0, first.radius! - 0.3, first.z + 0.5),
      ...[0, 0.25, 0.5, 0.75].map((share) => at(share, last.radius! + 1, last.z + 2.1)),
    ]
  })
}

// Draws one frame, from back to front:
//    1  sky, hills (photo) with a few lights, spill of the stage
//    2  dark mass of the terraces, heads further away than the stage
//    3  stage box: LED wall, ceiling and hanging lights (photo), floor
//    4  beams, haze, band (photo cut-outs), low fog, stage front
//    5  sorted by depth together with the heads (photo cut-outs): roof beam (photo), towers,
//       side screens, sound desk (screens from a photo), lamps on the terraces
//    6  glow of the LED pictures, distance haze, the dark foreground, vignette and grain
//    7  the outline drawing, through the same camera
// Only 3 and 4 change while the LED wall plays, so 1-2 and 5 can be kept as two layers.
export function createViewRenderer({ geometry, crowd, images, art }: ViewDeps) {
  const people = createCrowd(images, crowd)
  const stage = createStage(geometry, images, art)
  const structures = createStructures(geometry, images, art, people.drawHead)
  const finish = createFinish()

  const lamps = placeViewLamps(geometry)

  function drawSky(shot: Shot) {
    const { ctx, width, height, cam, focal, horizonY } = shot
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    const sky = ctx.createLinearGradient(0, horizonY - height * 0.75, 0, horizonY)
    VIEW.sky.forEach((color, i) => sky.addColorStop([0, 0.55, 1][i]!, color))
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, width, height)
    const { hill } = images.loaded
    if (hill) {
      const hillWidth = focal * 1.55
      const hillHeight = (hillWidth * HILL_SIZE[1]) / HILL_SIZE[0]
      const yaw = Math.atan2(cam.x, cam.y + 2.5)
      let x = width / 2 - yaw * focal * 0.9 - hillWidth * 0.5
      while (x > 0) x -= hillWidth * 2
      for (let i = 0; x < width; i++, x += hillWidth) {
        ctx.save()
        ctx.translate(x + (i % 2 ? hillWidth : 0), horizonY - hillHeight * 0.86)
        ctx.scale(i % 2 ? -1 : 1, 1)
        ctx.drawImage(hill, 0, 0, hillWidth + 1, hillHeight)
        for (const light of HILL_LIGHTS) {
          const r = (light.size * height) / 190
          ctx.drawImage(
            art.practical(),
            light.x * hillWidth - r,
            light.y * hillHeight - r,
            2 * r,
            2 * r,
          )
        }
        ctx.restore()
      }
    }
    const ground = ctx.createLinearGradient(0, horizonY, 0, height)
    VIEW.ground.forEach((color, i) => ground.addColorStop(i, color))
    ctx.fillStyle = ground
    ctx.fillRect(0, horizonY, width, height)
    stage.drawSpill(shot)
  }

  function drawTerraces({ cam, fillPoly }: Shot) {
    for (const section of geometry.sections) {
      const { bounds } = section
      const inside =
        cam.x > bounds.x0 - 1 &&
        cam.x < bounds.x1 + 1 &&
        cam.y > bounds.y0 - 1 &&
        cam.y < bounds.y1 + 1
      if (section.shape === 'rect' || inside) continue
      const first = section.rows[0]!
      const last = section.rows[section.rows.length - 1]!
      const outline: Vec3[] = []
      const edge = (radius: number, z: number, i: number) => {
        const a = lerp(section.angle![0], section.angle![1], i / 8) / DEG
        outline.push([Math.sin(a) * radius, Math.cos(a) * radius, z])
      }
      for (let i = 0; i <= 8; i++) edge(first.radius!, 0, i)
      for (let i = 8; i >= 0; i--) edge(last.radius! + 0.8, last.z + 0.5, i)
      fillPoly(outline, VIEW.terrace)
    }
  }

  /** The heads and everything else that can cover them, further or nearer than the stage. */
  function drawPeople(shot: Shot, behindStage: boolean) {
    const limit = shot.aimDistance + 2
    const wanted = (depth: number) => depth > limit === behindStage
    // A lamp near the camera would be a blot of light.
    const queue = lamps
      .map((lamp): DepthItem => [
        shot.depthOf(lamp[0], lamp[1]),
        () => shot.drawGlow(art.practical(), lamp, 0.6),
      ])
      .filter(([depth]) => depth > LAMP_NEAR && wanted(depth))
    // The stage is drawn between the two layers, so its own structures always come after it.
    if (!behindStage) queue.push(...structures(shot))
    queue.sort((a, b) => b[0] - a[0])
    let next = 0
    for (const head of people.visibleHeads(shot)) {
      if (!wanted(head.depth)) continue
      while (next < queue.length && queue[next]![0] > head.depth) queue[next++]![1]()
      people.drawHead(shot, head, art.phone())
    }
    while (next < queue.length) queue[next++]![1]()
  }

  function drawBehind(shot: Shot) {
    drawSky(shot)
    drawTerraces(shot)
    drawPeople(shot, true)
  }

  function drawAir(shot: Shot) {
    const { ctx, width, height, horizonY, aimDistance, project } = shot
    stage.drawAir(shot)
    // The further the stage, the more haze is in front of it.
    const stageY = project([0, -6, 5])[1]
    const distance = clamp((aimDistance - 18) / 26, 0, 1)
    ctx.globalCompositeOperation = 'screen'
    const haze = ctx.createLinearGradient(0, stageY - height * 0.3, 0, stageY + height * 0.36)
    haze.addColorStop(0, withAlpha(VIEW.haze, 0))
    haze.addColorStop(0.62, withAlpha(VIEW.haze, 0.04 + 0.12 * distance))
    haze.addColorStop(1, withAlpha(VIEW.haze, 0))
    ctx.fillStyle = haze
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
    // Darker towards the camera.
    const from = Math.min(height * 0.86, Math.max(horizonY, height * 0.5))
    const dark = ctx.createLinearGradient(0, from, 0, height)
    VIEW.foreground.forEach((color, i) => dark.addColorStop(i, color))
    ctx.fillStyle = dark
    ctx.fillRect(0, from, width, height - from)
    finish(ctx, width, height)
  }

  function renderView(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cam: ViewCamera,
    { lineOpacity, blockedBy, phase = 0, layers }: ViewFrame,
  ) {
    const shot = createShot(ctx, width, height, cam)
    const keep = (draw: (layer: Shot) => void) => {
      const canvas = makeCanvas(width, height)
      draw(createShot(canvas.getContext('2d')!, width, height, cam))
      return canvas
    }
    if (layers) {
      if (layers.behind?.width !== width || layers.behind.height !== height) layers.clear()
      layers.behind ??= keep(drawBehind)
      layers.front ??= keep((layer) => drawPeople(layer, false))
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.drawImage(layers.behind, 0, 0)
      stage.draw(shot, phase)
      ctx.drawImage(layers.front, 0, 0)
    } else {
      drawBehind(shot)
      stage.draw(shot, phase)
      drawPeople(shot, false)
    }
    drawAir(shot)
    if (lineOpacity > 0) drawLines(shot, geometry, lineOpacity, blockedBy)
  }

  /**
   * Only what stays in 2D over a backdrop: the outline drawing. `under` is a 2D picture that is
   * still fading out below it.
   */
  function renderOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cam: ViewCamera,
    { lineOpacity, blockedBy }: ViewFrame,
    under?: { picture: HTMLCanvasElement; opacity: number } | null,
  ) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, width, height)
    if (under) {
      ctx.globalAlpha = under.opacity
      ctx.drawImage(under.picture, 0, 0)
      ctx.globalAlpha = 1
    }
    if (lineOpacity <= 0) return
    drawLines(createShot(ctx, width, height, cam), geometry, lineOpacity, blockedBy)
  }

  return { renderView, renderOverlay }
}

export type ViewRenderer = ReturnType<typeof createViewRenderer>

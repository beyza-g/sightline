import { CROWD_SPRITES, type Images } from '../images'
import { DEG, clamp, lerp } from '../math'
import type { createScene } from '../scene'
import type { Box, LinkedGeometry } from '../types'
import { createBandFigures } from './figures'
import { NEAR, createProjector, type Vec2, type Vec3 } from './project3d'
import { drawScreenFeed } from './screenFeed'

export const AMBER = '#FFB224' // the selected group, everywhere
const WHITE = 'rgba(255,255,255,' // completed with an alpha value where it is used

export interface ViewCamera {
  x: number
  y: number
  eye: number
  nearLimit?: number
}

/** Just enough of a person to draw their head. The sound desk crew have no position. */
interface HeadPerson {
  sprite: number
  flip: boolean
  seated?: boolean
  x?: number
}

/** [depth, screenX, screenY, pixelsPerMetre, person] */
type Head = [number, number, number, number, HeadPerson]

export interface ViewDeps {
  geometry: LinkedGeometry
  crowd: ReturnType<typeof createScene>['crowd']
  images: Images
}

// Draws one frame, from back to front:
//    1  sky, hills (photo), blue glow behind the stage
//    2  dark mass of the terraces, heads further away than the stage
//    3  stage box: LED wall (photo), ceiling (photo), floor, hanging lights (photo)
//    4  light beams, haze (photo), band, monitors, stage front, second haze
//    5  sorted by depth together with the heads (photo cut-outs): roof beam (photo), towers,
//       side screens, sound desk (screens from a photo)
//    6  distance haze and vignette
//    7  the outline drawing, through the same camera
export function createViewRenderer({ geometry, crowd, images: imageStore }: ViewDeps) {
  const { desk } = geometry
  const bandFigures = createBandFigures()
  // Drawn once, when the haze image has settled.
  let screenFeed: HTMLCanvasElement | null = null
  imageStore.whenReady(() => (screenFeed = drawScreenFeed(imageStore.loaded.haze)))
  const getScreenFeed = () => screenFeed ?? undefined

  function renderView(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cam: ViewCamera,
    lineOpacity: number,
    blockedBy: string | null | undefined,
  ) {
    const images = imageStore.loaded
    const { headMips } = imageStore
    // --- Camera ---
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
    const focal = height * 1.13 * (width / height < 1.25 ? 0.86 : 1)
    const horizonY = height * 0.41 + (focal * (4.3 - cam.eye)) / aimDistance
    const { toCamera, toScreen, project, tracePath, drawTexturedQuad, drawSegment } =
      createProjector(ctx, {
        x: cam.x,
        y: cam.y,
        eye: cam.eye,
        forwardX,
        forwardY,
        rightX,
        rightY,
        focal,
        horizonY,
        width,
      })
    const fillPoly = (pts: Vec3[], fill: string) => {
      if (tracePath(pts)) {
        ctx.fillStyle = fill
        ctx.fill()
      }
    }
    // Canvas pixels per metre at a given depth.
    const pixelsAt = (d: number) => focal / d
    // sky + photographed hills at infinity
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    let gradient = ctx.createLinearGradient(0, horizonY - height * 0.75, 0, horizonY)
    gradient.addColorStop(0, '#02040c')
    gradient.addColorStop(0.55, '#071335')
    gradient.addColorStop(1, '#1b3f8f')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    if (images.hill) {
      const hw = focal * 1.55
      const hh = (hw * 397) / 1600
      const yaw = Math.atan2(cam.x, cam.y + 2.5)
      let o = width / 2 - yaw * focal * 0.9 - hw * 0.5
      while (o > 0) {
        o -= hw * 2
      }
      for (let i = 0; o < width; i++, o += hw) {
        ctx.save()
        ctx.translate(o + (i % 2 ? hw : 0), horizonY - hh * 0.86)
        ctx.scale(i % 2 ? -1 : 1, 1)
        ctx.drawImage(images.hill, 0, 0, hw + 1, hh)
        ctx.restore()
      }
    }
    ctx.fillStyle = '#02040b'
    ctx.fillRect(0, horizonY, width, height)
    const stageCamera = toCamera([0, -6, 5])
    const stageScreen = toScreen(stageCamera)
    const glowRadius = (focal * 17) / stageCamera[1]
    ctx.globalCompositeOperation = 'lighter'
    gradient = ctx.createRadialGradient(
      stageScreen[0],
      stageScreen[1],
      0,
      stageScreen[0],
      stageScreen[1],
      glowRadius,
    )
    gradient.addColorStop(0, 'rgba(60,120,255,.62)')
    gradient.addColorStop(0.45, 'rgba(20,70,220,.26)')
    gradient.addColorStop(1, 'rgba(0,20,90,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
    // --- Layer 2 ---
    // crowd
    // One entry per visible head: [depth, screenX, screenY, pixelsPerMetre, person]
    const heads: Head[] = []
    for (const c of crowd) {
      const a = c.x - cam.x
      const b = c.y - cam.y
      const d = a * forwardX + b * forwardY
      if (d < (cam.nearLimit || 0.62)) {
        continue
      }
      const r = a * rightX + b * rightY
      const X = width / 2 + (focal * r) / d
      const s = focal / d
      if (X < -s * 0.6 || X > width + s * 0.6) {
        continue
      }
      const Y = horizonY - (focal * (c.z - cam.eye)) / d
      if (Y > height + 4) {
        continue
      }
      if (!c.seated && Math.hypot(a, b) < 0.75) {
        continue
      }
      if (!c.seated && d < 1.7 && Math.abs(r) < 0.42 && c.z > cam.eye - 0.02) {
        continue
      }
      heads.push([d, X, Y, s, c])
    }
    // Heads nearer than 2.8 m use the blurred sheet (crowd-heads-near.webp): the foreground is out of focus.
    const drawHead = (h: Head) => {
      const m = CROWD_SPRITES[h[4].sprite]!
      const s = h[3] / m.ppm
      let l = 0
      let q = s
      while (q < 0.62 && l < 5) {
        q *= 2
        l++
      }
      let im = headMips[Math.min(l, headMips.length - 1)]
      let k = 1 / (1 << l)
      if (h[0] < 2.8 && images.near) {
        im = images.near
        k = 0.5
      }
      if (!im) {
        return
      }
      // Standing people near the camera get a dark body under the cut-out.
      if (!h[4].seated && h[4].x !== undefined && h[0] < 15) {
        const b0 = h[2] + m.h * s - m.headY * s - h[3] * 0.12
        const b1 = horizonY + (focal * cam.eye) / h[0]
        if (b1 > b0) {
          ctx.fillStyle = '#03071a'
          ctx.fillRect(h[1] - h[3] * 0.2, b0, h[3] * 0.4, b1 - b0)
        }
      }
      ctx.save()
      ctx.translate(h[1], h[2])
      if (h[4].flip) {
        ctx.scale(-1, 1)
      }
      ctx.drawImage(
        im,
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
    }
    for (const q of geometry.sections) {
      if (
        q.shape === 'rect' ||
        (cam.x > q.bounds.x0 - 1 &&
          cam.x < q.bounds.x1 + 1 &&
          cam.y > q.bounds.y0 - 1 &&
          cam.y < q.bounds.y1 + 1)
      ) {
        continue
      }
      const l = q.rows[q.rows.length - 1]!
      const o: Vec3[] = []
      for (let i = 0; i <= 8; i++) {
        const a = lerp(q.angle![0], q.angle![1], i / 8) / DEG
        o.push([Math.sin(a) * q.rows[0]!.radius!, Math.cos(a) * q.rows[0]!.radius!, 0])
      }
      for (let i = 8; i >= 0; i--) {
        const a = lerp(q.angle![0], q.angle![1], i / 8) / DEG
        o.push([Math.sin(a) * (l.radius! + 0.8), Math.cos(a) * (l.radius! + 0.8), l.z + 0.5])
      }
      fillPoly(o, '#050b22')
    }
    heads.sort((a, b) => b[0] - a[0])
    // From here on, things that can cover each other wait in `items` as [depth, draw].
    const behindStage = aimDistance + 2
    const items: [number, () => void][] = []
    let nextHead = 0
    while (nextHead < heads.length && heads[nextHead]![0] > behindStage) {
      drawHead(heads[nextHead++]!)
    }
    // --- Layer 3 ---
    // stage
    const stageBox = geometry.stage
    const stageLeftX = stageBox.x[0]
    const stageRightX = stageBox.x[1]
    const floorZ = stageBox.z as number
    if (cam.x > stageLeftX) {
      fillPoly(
        [
          [stageLeftX, -9, floorZ],
          [stageLeftX, 0, floorZ],
          [stageLeftX, 0, 11],
          [stageLeftX, -9, 11],
        ],
        '#0a2a86',
      )
    }
    if (cam.x < stageRightX) {
      fillPoly(
        [
          [stageRightX, -9, floorZ],
          [stageRightX, 0, floorZ],
          [stageRightX, 0, 11],
          [stageRightX, -9, 11],
        ],
        '#0a2a86',
      )
    }
    drawTexturedQuad(
      images.stage,
      2,
      2,
      1196,
      457,
      [stageLeftX, -9, 10],
      [stageRightX, -9, 10],
      [stageRightX, -9, floorZ],
      [stageLeftX, -9, floorZ],
      12,
      3,
    )
    fillPoly(
      [
        [stageLeftX, -9, 10],
        [stageRightX, -9, 10],
        [stageRightX, -9, 11],
        [stageLeftX, -9, 11],
      ],
      '#081c5c',
    )
    drawTexturedQuad(
      images.stage,
      2,
      472,
      1196,
      296,
      [stageLeftX, 0, 11],
      [stageRightX, 0, 11],
      [stageRightX, -9, 11],
      [stageLeftX, -9, 11],
      10,
      4,
    )
    {
      const a = project([0, -9, floorZ])
      const b = project([0, 0, floorZ])
      if (
        tracePath([
          [stageLeftX, -10, floorZ],
          [stageRightX, -10, floorZ],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ])
      ) {
        gradient = ctx.createLinearGradient(0, a[1], 0, Math.max(b[1], a[1] + 2))
        gradient.addColorStop(0, '#8fc3ff')
        gradient.addColorStop(0.35, '#2f6cf2')
        gradient.addColorStop(1, '#071c58')
        ctx.fillStyle = gradient
        ctx.fill()
      }
    }
    ctx.globalCompositeOperation = 'screen'
    drawTexturedQuad(
      images.stage,
      2,
      862,
      1196,
      96,
      [-8.6, -5, 10.6],
      [8.6, -5, 10.6],
      [8.6, -5, 9.1],
      [-8.6, -5, 9.1],
      8,
      1,
    )
    // --- Layer 4 ---
    // light beams
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1
      const A = toCamera([u * 9.5, -1, 10.7])
      const bx = u * 9.5 * (i % 2 ? 0.15 : 1.15) + (i % 2 ? 3.2 * (u < 0 ? 1 : -1) : 0)
      const B = [toCamera([bx - 1.1, -6.5, floorZ]), toCamera([bx + 1.1, -6.5, floorZ])] as const
      if (A[1] < NEAR || B[0][1] < NEAR || B[1][1] < NEAR) {
        continue
      }
      const a = toScreen(A)
      const b = toScreen(B[0])
      const c = toScreen(B[1])
      gradient = ctx.createLinearGradient(a[0], a[1], (b[0] + c[0]) / 2, b[1])
      gradient.addColorStop(0, 'rgba(205,228,255,.34)')
      gradient.addColorStop(1, 'rgba(80,140,255,0)')
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.moveTo(a[0] - 1, a[1])
      ctx.lineTo(a[0] + 1, a[1])
      ctx.lineTo(c[0], c[1])
      ctx.lineTo(b[0], b[1])
      ctx.fill()
      const rr = pixelsAt(A[1]) * 0.42
      gradient = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], rr)
      gradient.addColorStop(0, 'rgba(240,248,255,.95)')
      gradient.addColorStop(0.25, 'rgba(140,190,255,.5)')
      gradient.addColorStop(1, 'rgba(40,90,255,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(a[0] - rr, a[1] - rr, rr * 2, rr * 2)
    }
    for (const [ax, bx, by, bz] of [
      [-10, -21, 22, 19],
      [-6.5, -9, 26, 22],
      [6.5, 9, 26, 22],
      [10, 21, 22, 19],
    ] as const) {
      const A = toCamera([ax, -1.5, 11])
      const B = toCamera([bx, by * 0.35, bz])
      if (A[1] < NEAR || B[1] < 1.5) {
        continue
      }
      const a = toScreen(A)
      const b = toScreen(B)
      const w = pixelsAt(B[1]) * 1.5
      gradient = ctx.createLinearGradient(a[0], a[1], b[0], b[1])
      gradient.addColorStop(0, 'rgba(120,170,255,.34)')
      gradient.addColorStop(1, 'rgba(60,110,255,0)')
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.moveTo(a[0] - 1.5, a[1])
      ctx.lineTo(a[0] + 1.5, a[1])
      ctx.lineTo(b[0] + w, b[1])
      ctx.lineTo(b[0] - w, b[1])
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
    if (images.haze) {
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = 0.5
      const hw = (focal * 30) / stageCamera[1]
      ctx.drawImage(
        images.haze,
        stageScreen[0] - hw * 0.62,
        stageScreen[1] - hw * 0.3,
        hw,
        hw * 0.6,
      )
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    const figures = bandFigures()
    // Stand a drawn figure on the stage: feet at (X, Y, zz), h metres tall.
    const drawFigure = (im: HTMLCanvasElement, X: number, Y: number, zz: number, h: number) => {
      const v = toCamera([X, Y, zz])
      if (v[1] < NEAR) {
        return
      }
      const s = toScreen(v)
      const k = (pixelsAt(v[1]) * h) / (im.height / 1.12)
      ctx.drawImage(
        im,
        s[0] - im.width * 0.4545 * k,
        s[1] - im.height * 0.9464 * k,
        im.width * k,
        im.height * k,
      )
    }
    fillPoly(
      [
        [-1.9, -6.2, floorZ],
        [1.9, -6.2, floorZ],
        [1.9, -6.2, floorZ + 0.55],
        [-1.9, -6.2, floorZ + 0.55],
      ],
      '#06143c',
    )
    const band: Parameters<typeof drawFigure>[] = [
      [figures.drum, 0, -7, floorZ + 0.55, 1.75],
      [figures.gtr, -5, -4.2, floorZ, 1.82],
      [figures.bass, 5, -4.4, floorZ, 1.86],
      [
        figures.sing,
        geometry.artist.x,
        geometry.artist.y,
        geometry.artist.z,
        geometry.artist.height,
      ],
    ]
    band.sort((a, b) => toCamera([b[1], b[2], 0])[1] - toCamera([a[1], a[2], 0])[1])
    band.forEach((b) => drawFigure(...b))
    for (const mx of [-7.5, -2.6, 2.6, 7.5]) {
      fillPoly(
        [
          [mx - 0.45, -0.5, floorZ],
          [mx + 0.45, -0.5, floorZ],
          [mx + 0.38, -0.7, floorZ + 0.38],
          [mx - 0.38, -0.7, floorZ + 0.38],
        ],
        '#030816',
      )
    }
    if (cam.y > 0) {
      if (
        tracePath([
          [stageLeftX, 0, 0],
          [stageRightX, 0, 0],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ])
      ) {
        ctx.fillStyle = '#040a1f'
        ctx.fill()
      }
      fillPoly(
        [
          [stageLeftX, 0, floorZ - 0.08],
          [stageRightX, 0, floorZ - 0.08],
          [stageRightX, 0, floorZ],
          [stageLeftX, 0, floorZ],
        ],
        '#3f7dff',
      )
    }
    if (cam.x < stageLeftX) {
      fillPoly(
        [
          [stageLeftX, -10, 0],
          [stageLeftX, 0, 0],
          [stageLeftX, 0, floorZ],
          [stageLeftX, -10, floorZ],
        ],
        '#040a1f',
      )
    }
    if (cam.x > stageRightX) {
      fillPoly(
        [
          [stageRightX, -10, 0],
          [stageRightX, 0, 0],
          [stageRightX, 0, floorZ],
          [stageRightX, -10, floorZ],
        ],
        '#040a1f',
      )
    }
    if (images.haze) {
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = 0.22
      const hw = (focal * 34) / stageCamera[1]
      ctx.drawImage(
        images.haze,
        stageScreen[0] - hw * 0.32,
        stageScreen[1] - hw * 0.42,
        hw,
        hw * 0.66,
      )
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    // --- Layer 5 ---
    // roof beam
    // Depth of a floor point, used for sorting.
    const depthOf = (a: number, b: number) => toCamera([a, b, 0])[1]
    const roof = geometry.roof
    items.push([
      depthOf(0, 0) - 0.1,
      () => {
        drawTexturedQuad(
          images.stage,
          2,
          782,
          1196,
          66,
          [roof.x[0], 0, roof.z[1]],
          [roof.x[1], 0, roof.z[1]],
          [roof.x[1], 0, roof.z[0]],
          [roof.x[0], 0, roof.z[0]],
          10,
          1,
        )
        if (cam.x < roof.x[0]) {
          drawTexturedQuad(
            images.stage,
            2,
            782,
            500,
            66,
            [roof.x[0], -9, roof.z[1]],
            [roof.x[0], 0, roof.z[1]],
            [roof.x[0], 0, roof.z[0]],
            [roof.x[0], -9, roof.z[0]],
            5,
            1,
          )
        }
        if (cam.x > roof.x[1]) {
          drawTexturedQuad(
            images.stage,
            2,
            782,
            500,
            66,
            [roof.x[1], 0, roof.z[1]],
            [roof.x[1], -9, roof.z[1]],
            [roof.x[1], -9, roof.z[0]],
            [roof.x[1], 0, roof.z[0]],
            5,
            1,
          )
        }
      },
    ])
    // One face of a truss tower.
    const drawLattice = (A: Vec2, B: Vec2, z0: number, z1: number) => {
      fillPoly(
        [
          [...A, z0],
          [...B, z0],
          [...B, z1],
          [...A, z1],
        ],
        'rgba(6,14,40,.86)',
      )
      ctx.strokeStyle = 'rgba(150,190,255,.62)'
      ctx.lineWidth = Math.max(1, height / 620)
      const n = 16
      ctx.beginPath()
      let ok = true
      for (let i = 0; i <= n; i++) {
        const v = toCamera([...(i % 2 ? B : A), lerp(z0, z1, i / n)])
        if (v[1] < NEAR) {
          ok = false
          break
        }
        const s = toScreen(v)
        if (i) {
          ctx.lineTo(s[0], s[1])
        } else {
          ctx.moveTo(s[0], s[1])
        }
      }
      if (ok) {
        ctx.stroke()
      }
      for (const q of [A, B]) {
        const a = toCamera([...q, z0])
        const b = toCamera([...q, z1])
        if (a[1] < NEAR) {
          continue
        }
        const p = toScreen(a)
        const r = toScreen(b)
        ctx.beginPath()
        ctx.moveTo(p[0], p[1])
        ctx.lineTo(r[0], r[1])
        ctx.stroke()
      }
    }
    geometry.towers.forEach((t) => {
      const [a, b] = t.x
      const [c, d] = t.y
      items.push([
        depthOf((a + b) / 2, (c + d) / 2),
        () => {
          if (cam.x < a) {
            drawLattice([a, c], [a, d], ...t.z)
          }
          if (cam.x > b) {
            drawLattice([b, c], [b, d], ...t.z)
          }
          if (cam.y > d) {
            drawLattice([a, d], [b, d], ...t.z)
          }
        },
      ])
    })
    geometry.screens.forEach((s) => {
      const [a, b] = s.x
      const y = s.y
      const [c, d] = s.z
      items.push([
        depthOf((a + b) / 2, y),
        () => {
          fillPoly(
            [
              [a - 0.12, y, c - 0.12],
              [b + 0.12, y, c - 0.12],
              [b + 0.12, y, d + 0.12],
              [a - 0.12, y, d + 0.12],
            ],
            '#02050f',
          )
          if (cam.y > y + 0.05) {
            drawTexturedQuad(
              getScreenFeed(),
              1,
              1,
              618,
              658,
              [a, y, d],
              [b, y, d],
              [b, y, c],
              [a, y, c],
              6,
              3,
            )
            const m = toCamera([(a + b) / 2, y, (c + d) / 2])
            if (m[1] > 1) {
              const p = toScreen(m)
              const r = pixelsAt(m[1]) * 7
              ctx.globalCompositeOperation = 'lighter'
              gradient = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r)
              gradient.addColorStop(0, 'rgba(70,130,255,.2)')
              gradient.addColorStop(1, 'rgba(0,30,120,0)')
              ctx.fillStyle = gradient
              ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r)
              ctx.globalCompositeOperation = 'source-over'
            }
          }
          if (cam.x < a) {
            fillPoly(
              [
                [a, y - 0.2, c],
                [a, y + 0.2, c],
                [a, y + 0.2, d],
                [a, y - 0.2, d],
              ],
              '#0a1430',
            )
          }
          if (cam.x > b) {
            fillPoly(
              [
                [b, y - 0.2, c],
                [b, y + 0.2, c],
                [b, y + 0.2, d],
                [b, y - 0.2, d],
              ],
              '#0a1430',
            )
          }
          if (cam.y <= y + 0.05) {
            ctx.strokeStyle = 'rgba(110,150,230,.32)'
            ctx.lineWidth = Math.max(1, height / 700)
            for (let i = 1; i < 5; i++) {
              drawSegment([lerp(a, b, i / 5), y, c], [lerp(a, b, i / 5), y, d])
              drawSegment([a, y, lerp(c, d, i / 5)], [b, y, lerp(c, d, i / 5)])
            }
          }
        },
      ])
    })
    // sound desk
    const [deskX0, deskX1] = desk.x
    const [deskY0, deskY1] = desk.y
    const deskDepth = depthOf(cam.x > deskX1 ? deskX1 : cam.x < deskX0 ? deskX0 : cam.x, deskY1)
    items.push([
      deskDepth,
      () => {
        const bx = (z0: number, z1: number, c1: string, c2: string, c3: string) => {
          if (cam.eye > z1) {
            fillPoly(
              [
                [deskX0, deskY0, z1],
                [deskX1, deskY0, z1],
                [deskX1, deskY1, z1],
                [deskX0, deskY1, z1],
              ],
              c3,
            )
          }
          if (cam.eye < z0) {
            fillPoly(
              [
                [deskX0, deskY0, z0],
                [deskX1, deskY0, z0],
                [deskX1, deskY1, z0],
                [deskX0, deskY1, z0],
              ],
              '#02050f',
            )
          }
          if (cam.x < deskX0) {
            fillPoly(
              [
                [deskX0, deskY0, z0],
                [deskX0, deskY1, z0],
                [deskX0, deskY1, z1],
                [deskX0, deskY0, z1],
              ],
              c2,
            )
          }
          if (cam.x > deskX1) {
            fillPoly(
              [
                [deskX1, deskY0, z0],
                [deskX1, deskY1, z0],
                [deskX1, deskY1, z1],
                [deskX1, deskY0, z1],
              ],
              c2,
            )
          }
          fillPoly(
            [
              [deskX0, deskY1, z0],
              [deskX1, deskY1, z0],
              [deskX1, deskY1, z1],
              [deskX0, deskY1, z1],
            ],
            c1,
          )
        }
        ctx.strokeStyle = '#0b1a44'
        for (const [a, b] of [
          [deskX0, deskY0],
          [deskX1, deskY0],
        ] as const) {
          const d = depthOf(a, b)
          if (d > NEAR) {
            ctx.lineWidth = Math.max(1, pixelsAt(d) * 0.06)
            drawSegment([a, b, 0], [a, b, desk.canopy[0]])
          }
        }
        if (cam.y > deskY0) {
          drawTexturedQuad(
            images.desk,
            0,
            0,
            900,
            269,
            [deskX0 + 0.15, 11.6, 1.62],
            [deskX1 - 0.15, 11.6, 1.62],
            [deskX1 - 0.15, 11.9, 0.85],
            [deskX0 + 0.15, 11.9, 0.85],
            6,
            1,
          )
        }
        ;(
          [
            [-1.7, 12.6, 7],
            [0.15, 12.8, 0],
            [1.75, 12.5, 6],
          ] as const
        ).forEach(([a, b, sp]) => {
          const v = toCamera([a, b, desk.crew[1] - 0.06])
          if (v[1] > 0.7) {
            const s = toScreen(v)
            drawHead([
              v[1],
              s[0],
              s[1],
              pixelsAt(v[1]),
              {
                sprite: sp,
                flip: a > 0,
              },
            ])
          }
        })
        bx(0, desk.console[1], '#050b20', '#040918', '#0a1840')
        ctx.strokeStyle = 'rgba(120,170,255,.75)'
        ctx.lineWidth = Math.max(1, height / 520)
        drawSegment([deskX0, deskY1, 1.2], [deskX1, deskY1, 1.2])
        ctx.strokeStyle = '#0b1a44'
        for (const a of [deskX0, deskX1]) {
          const d = depthOf(a, deskY1)
          if (d > NEAR) {
            ctx.lineWidth = Math.max(1, pixelsAt(d) * 0.06)
            drawSegment([a, deskY1, 0], [a, deskY1, desk.canopy[0]])
          }
        }
        bx(desk.canopy[0], desk.canopy[1], '#0a1533', '#070f28', '#101f4c')
        ctx.strokeStyle = 'rgba(120,170,255,.5)'
        ctx.lineWidth = Math.max(1, height / 520)
        drawSegment([deskX0, deskY1, 3], [deskX1, deskY1, 3])
        drawSegment([deskX0, deskY0, 3], [deskX1, deskY0, 3])
      },
    ])
    items.sort((a, b) => b[0] - a[0])
    let nextItem = 0
    for (; nextHead < heads.length; nextHead++) {
      while (nextItem < items.length && items[nextItem]![0] > heads[nextHead]![0]) {
        items[nextItem++]![1]()
      }
      drawHead(heads[nextHead]!)
    }
    while (nextItem < items.length) {
      items[nextItem++]![1]()
    }
    // --- Layer 6 ---
    // distance haze + vignette
    const hazeAmount = clamp((aimDistance - 18) / 26, 0, 1)
    ctx.globalCompositeOperation = 'screen'
    gradient = ctx.createLinearGradient(
      0,
      stageScreen[1] - height * 0.3,
      0,
      stageScreen[1] + height * 0.42,
    )
    gradient.addColorStop(0, 'rgba(20,50,140,0)')
    gradient.addColorStop(0.6, 'rgba(38,84,200,' + (0.05 + 0.17 * hazeAmount) + ')')
    gradient.addColorStop(1, 'rgba(20,50,140,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
    gradient = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      height * 0.4,
      width / 2,
      height * 0.5,
      Math.max(width, height) * 0.72,
    )
    gradient.addColorStop(0, 'rgba(1,3,12,0)')
    gradient.addColorStop(1, 'rgba(1,3,12,.62)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    // --- Layer 7 ---
    // Whatever blocks the view is outlined in amber.
    // the drawing, same camera
    if (lineOpacity > 0) {
      ctx.globalAlpha = lineOpacity
      ctx.lineCap = 'round'
      const lw = Math.max(1, height / 480)
      const W1 = WHITE + '.92)'
      const W2 = WHITE + '.5)'
      const E = (b: Box, c: string, w: number) => {
        ctx.strokeStyle = c
        ctx.lineWidth = w
        const [a0, a1] = b.x
        const [b0, b1] = b.y
        const [c0, c1] = b.z
        for (const z of [c0, c1]) {
          drawSegment([a0, b0, z], [a1, b0, z])
          drawSegment([a0, b1, z], [a1, b1, z])
          drawSegment([a0, b0, z], [a0, b1, z])
          drawSegment([a1, b0, z], [a1, b1, z])
        }
        for (const a of [a0, a1]) {
          for (const b2 of [b0, b1]) {
            drawSegment([a, b2, c0], [a, b2, c1])
          }
        }
      }
      ctx.shadowColor = 'rgba(0,10,50,.8)'
      ctx.shadowBlur = 3
      E(
        {
          x: stageBox.x,
          y: stageBox.y,
          z: [0, floorZ],
        },
        W1,
        lw,
      )
      ctx.strokeStyle = W2
      ctx.lineWidth = lw
      drawSegment([stageLeftX, -9, floorZ], [stageLeftX, -9, 10])
      drawSegment([stageRightX, -9, floorZ], [stageRightX, -9, 10])
      drawSegment([stageLeftX, -9, 10], [stageRightX, -9, 10])
      geometry.towers.forEach((t) =>
        E(t, blockedBy === 'tower' ? AMBER : W2, blockedBy === 'tower' ? lw * 1.5 : lw),
      )
      E(roof, W2, lw)
      geometry.screens.forEach((s) => {
        const o = blockedBy === 'screen-' + s.id
        ctx.strokeStyle = o ? AMBER : W1
        ctx.lineWidth = o ? lw * 1.7 : lw * 1.2
        const [a, b] = s.x
        const [c, d] = s.z
        const y = s.y
        drawSegment([a, y, c], [b, y, c])
        drawSegment([b, y, c], [b, y, d])
        drawSegment([b, y, d], [a, y, d])
        drawSegment([a, y, d], [a, y, c])
      })
      ;[desk.console, desk.canopy].forEach((z) =>
        E(
          {
            x: desk.x,
            y: desk.y,
            z,
          },
          blockedBy === 'desk' ? AMBER : W2,
          blockedBy === 'desk' ? lw * 1.5 : lw,
        ),
      )
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    }
  }

  return renderView
}

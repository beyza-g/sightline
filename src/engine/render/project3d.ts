import { lerp } from '../math'

export type Vec2 = [number, number]
export type Vec3 = [number, number, number]

/** Nothing closer than this (metres) is drawn. */
export const NEAR = 0.35

export interface Lens {
  /** Eye position. */
  x: number
  y: number
  eye: number
  forwardX: number
  forwardY: number
  rightX: number
  rightY: number
  focal: number
  horizonY: number
  /** The middle of the picture. */
  centreX: number
}

/** The camera of one frame, and the drawing steps that go through it. */
export function createProjector(ctx: CanvasRenderingContext2D, lens: Lens) {
  const { x, y, eye, forwardX, forwardY, rightX, rightY, focal, horizonY, centreX } = lens

  // World point -> [right, forward, up] in metres from the eye.
  const toCamera = (p: Vec3): Vec3 => {
    const a = p[0] - x
    const b = p[1] - y
    return [a * rightX + b * rightY, a * forwardX + b * forwardY, p[2] - eye]
  }

  // Camera point -> canvas pixels.
  const toScreen = (v: Vec3): Vec2 => [
    centreX + (focal * v[0]) / v[1],
    horizonY - (focal * v[2]) / v[1],
  ]

  const project = (p: Vec3) => toScreen(toCamera(p))

  // Cut a polygon where it passes behind the eye.
  const clipNear = (a: Vec3[]) => {
    const o: Vec3[] = []
    for (let i = 0; i < a.length; i++) {
      const p = a[i]!
      const q = a[(i + 1) % a.length]!
      const pi = p[1] > NEAR
      const qi = q[1] > NEAR
      if (pi) o.push(p)
      if (pi !== qi) {
        const t = (NEAR - p[1]) / (q[1] - p[1])
        o.push([lerp(p[0], q[0], t), NEAR, lerp(p[2], q[2], t)])
      }
    }
    return o
  }

  const tracePath = (pts: Vec3[]) => {
    const c = clipNear(pts.map(toCamera))
    if (c.length < 3) return false
    ctx.beginPath()
    c.forEach((v, i) => {
      const s = toScreen(v)
      if (i) ctx.lineTo(s[0], s[1])
      else ctx.moveTo(s[0], s[1])
    })
    ctx.closePath()
    return true
  }

  // Draw one triangle of an image onto one triangle of the canvas. Grown by 1.1 px to hide the seams.
  const drawTriangle = (
    im: CanvasImageSource,
    s0: Vec2,
    s1: Vec2,
    s2: Vec2,
    d0: Vec2,
    d1: Vec2,
    d2: Vec2,
  ) => {
    const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1])
    if (!den) return
    const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den
    const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den
    const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den
    const e = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den
    const mx = (d0[0] + d1[0] + d2[0]) / 3
    const my = (d0[1] + d1[1] + d2[1]) / 3
    const grow = (p: Vec2): Vec2 => {
      const dx = p[0] - mx
      const dy = p[1] - my
      const l = Math.hypot(dx, dy) || 1
      return [p[0] + (dx / l) * 1.1, p[1] + (dy / l) * 1.1]
    }
    ctx.save()
    ctx.beginPath()
    ;[d0, d1, d2].map(grow).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
    ctx.closePath()
    ctx.clip()
    ctx.transform(a, b, c, e, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - e * s0[1])
    ctx.drawImage(im, 0, 0)
    ctx.restore()
  }

  // Put a rectangle of an image (sx, sy, sw, sh) on a 3D quad (A, B, C, D = clockwise from top left).
  // Split into nx x ny cells, so that perspective looks right on a 2D canvas.
  const drawTexturedQuad = (
    im: CanvasImageSource | undefined,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    A: Vec3,
    B: Vec3,
    C: Vec3,
    D: Vec3,
    nx: number,
    ny: number,
  ) => {
    if (!im) return
    const at = (u: number, v: number) =>
      ([0, 1, 2] as const).map((i) => lerp(lerp(A[i], B[i], u), lerp(D[i], C[i], u), v)) as Vec3
    const g: { s: Vec2 | null; t: Vec2 }[] = []
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const v = toCamera(at(i / nx, j / ny))
        g.push({
          s: v[1] > NEAR ? toScreen(v) : null,
          t: [sx + (sw * i) / nx, sy + (sh * j) / ny],
        })
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = g[j * (nx + 1) + i]!
        const b = g[j * (nx + 1) + i + 1]!
        const c = g[(j + 1) * (nx + 1) + i + 1]!
        const d = g[(j + 1) * (nx + 1) + i]!
        if (!(a.s && b.s && c.s && d.s)) continue
        drawTriangle(im, a.t, b.t, c.t, a.s, b.s, c.s)
        drawTriangle(im, a.t, c.t, d.t, a.s, c.s, d.s)
      }
    }
  }

  // Adds a 3D line, cut at the near limit, to the current path.
  const traceSegment = (p: Vec3, q: Vec3) => {
    let a = toCamera(p)
    let b = toCamera(q)
    if (a[1] < NEAR && b[1] < NEAR) return
    if (a[1] < NEAR) {
      const t = (NEAR - a[1]) / (b[1] - a[1])
      a = [lerp(a[0], b[0], t), NEAR, lerp(a[2], b[2], t)]
    }
    if (b[1] < NEAR) {
      const t = (NEAR - b[1]) / (a[1] - b[1])
      b = [lerp(b[0], a[0], t), NEAR, lerp(b[2], a[2], t)]
    }
    const s = toScreen(a)
    const r = toScreen(b)
    ctx.moveTo(s[0], s[1])
    ctx.lineTo(r[0], r[1])
  }

  // One 3D line in the current stroke style.
  const drawSegment = (p: Vec3, q: Vec3) => {
    ctx.beginPath()
    traceSegment(p, q)
    ctx.stroke()
  }

  return {
    toCamera,
    toScreen,
    project,
    clipNear,
    tracePath,
    drawTexturedQuad,
    traceSegment,
    drawSegment,
  }
}

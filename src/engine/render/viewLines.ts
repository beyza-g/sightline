// The outline drawing over the seat view ("Çizim"), through the same camera. Whatever blocks the view
// is outlined in amber.
import type { Box, LinkedGeometry } from '../types'
import { AMBER, VIEW } from './palette'
import type { Vec3 } from './project3d'
import type { Shot } from './shot'

export function drawLines(
  { ctx, height, traceSegment }: Shot,
  geometry: LinkedGeometry,
  lineOpacity: number,
  blockedBy: string | null | undefined,
) {
  const { desk, roof, stage: stageBox } = geometry
  const [stageLeftX, stageRightX] = stageBox.x
  const floorZ = stageBox.z as number
  ctx.globalAlpha = lineOpacity
  ctx.lineCap = 'round'
  const lw = Math.max(1, height / 480)
  const W1 = VIEW.line
  const W2 = VIEW.lineFaint
  // Every stroke blurs its shadow, which is the dearest step of a moving frame, so the parallel
  // edges of a box are one stroke. Edges that meet are not: their overlap makes the corners brighter.
  const strokeLines = (color: string, width: number, lines: [from: Vec3, to: Vec3][]) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    for (const [from, to] of lines) traceSegment(from, to)
    ctx.stroke()
  }
  const E = (b: Box, c: string, w: number) => {
    const [a0, a1] = b.x
    const [b0, b1] = b.y
    const [c0, c1] = b.z
    const pairs = <A, B>(as: A[], bs: B[]) => as.flatMap((p) => bs.map((q) => [p, q] as const))
    const along = (edges: [Vec3, Vec3][]) => strokeLines(c, w, edges)
    along(
      pairs([b0, b1], [c0, c1]).map(([y, z]) => [
        [a0, y, z],
        [a1, y, z],
      ]),
    )
    along(
      pairs([a0, a1], [c0, c1]).map(([x, z]) => [
        [x, b0, z],
        [x, b1, z],
      ]),
    )
    along(
      pairs([a0, a1], [b0, b1]).map(([x, y]) => [
        [x, y, c0],
        [x, y, c1],
      ]),
    )
  }
  ctx.shadowColor = VIEW.lineShadow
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
  strokeLines(W2, lw, [
    [
      [stageLeftX, -9, floorZ],
      [stageLeftX, -9, 10],
    ],
    [
      [stageRightX, -9, floorZ],
      [stageRightX, -9, 10],
    ],
  ])
  strokeLines(W2, lw, [
    [
      [stageLeftX, -9, 10],
      [stageRightX, -9, 10],
    ],
  ])
  geometry.towers.forEach((t) =>
    E(t, blockedBy === 'tower' ? AMBER : W2, blockedBy === 'tower' ? lw * 1.5 : lw),
  )
  E(roof, W2, lw)
  geometry.screens.forEach((s) => {
    const o = blockedBy === 'screen-' + s.id
    const [a, b] = s.x
    const [c, d] = s.z
    const y = s.y
    const color = o ? AMBER : W1
    const width = o ? lw * 1.7 : lw * 1.2
    strokeLines(color, width, [
      [
        [a, y, c],
        [b, y, c],
      ],
      [
        [a, y, d],
        [b, y, d],
      ],
    ])
    strokeLines(color, width, [
      [
        [a, y, c],
        [a, y, d],
      ],
      [
        [b, y, c],
        [b, y, d],
      ],
    ])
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

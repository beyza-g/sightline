// The outline drawing over the seat view ("Çizim"), through the same camera. Whatever blocks the view
// is outlined in amber.
import type { Box, LinkedGeometry } from '../types'
import { AMBER, VIEW } from './palette'
import type { Shot } from './shot'

export function drawLines(
  { ctx, height, drawSegment }: Shot,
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

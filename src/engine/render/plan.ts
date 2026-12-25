import { DEG } from '../math'
import type { LinkedGeometry } from '../types'
import { AMBER } from './view'

/** A group, or a bare point while the inset moves between two groups. */
export interface PlanPlace {
  x: number
  y: number
  section?: { id: string } | null
}

// The inset with the sight cone: top view, stage at the top.
// The caller animates the point between two seats (480 ms, ease-out cubic).
export function createPlanRenderer(geometry: LinkedGeometry) {
  const { desk } = geometry

  return function drawPlan(canvas: HTMLCanvasElement, place: PlanPlace) {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) {
      return
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = width * ratio
    canvas.height = height * ratio
    const ctx = canvas.getContext('2d')!
    ctx.scale(ratio, ratio)
    const scale = Math.min(width / 73, height / 52)
    const toX = (a: number) => width / 2 + a * scale
    const toY = (b: number) => height / 2 + (b - 12.2) * scale
    ctx.clearRect(0, 0, width, height)
    geometry.sections.forEach((q) => {
      const me = place.section && place.section.id === q.id
      ctx.fillStyle = me ? 'rgba(255,255,255,.55)' : 'rgba(160,190,255,.26)'
      ctx.beginPath()
      if (q.shape === 'rect') {
        ctx.rect(
          toX(q.x![0]),
          toY(q.y![0]),
          (q.x![1] - q.x![0]) * scale,
          (q.y![1] - q.y![0]) * scale,
        )
      } else {
        const a0 = Math.PI / 2 - q.angle![0] / DEG
        const a1 = Math.PI / 2 - q.angle![1] / DEG
        const r0 = q.rows[0]!.radius! * scale
        const r1 = (q.rows[q.rows.length - 1]!.radius! + 0.8) * scale
        ctx.arc(toX(0), toY(0), r1, a0, a1, true)
        ctx.arc(toX(0), toY(0), r0, a1, a0, false)
        ctx.closePath()
      }
      ctx.fill()
    })
    ctx.fillStyle = 'rgba(2,77,223,.75)'
    ctx.beginPath()
    ctx.moveTo(toX(0), toY(0))
    ctx.arc(toX(0), toY(0), 14 * scale, Math.PI / 2 - 78 / DEG, Math.PI / 2 + 78 / DEG)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.35)'
    ctx.fillRect(toX(desk.x[0]), toY(desk.y[0]), 5.4 * scale, 2.7 * scale)
    ctx.fillStyle = '#fff'
    ctx.fillRect(toX(-11), toY(-10), 22 * scale, 10 * scale)
    geometry.screens.forEach((q) => ctx.fillRect(toX(q.x[0]), toY(-2) - 1.2, 6.2 * scale, 2.4))
    // The cone opens to the stage corners that the person really faces, which differ in the side sections.
    const coneEnds: [number, number][] =
      place.y < 0
        ? [
            [Math.sign(place.x) * 11, 0],
            [Math.sign(place.x) * 11, -10],
          ]
        : place.y < 4 && Math.abs(place.x) > 18
          ? [
              [Math.sign(place.x) * 11, -10],
              [-Math.sign(place.x) * 11, 0],
            ]
          : [
              [-11, 0],
              [11, 0],
            ]
    ctx.fillStyle = 'rgba(255,178,36,.38)'
    ctx.strokeStyle = AMBER
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(toX(place.x), toY(place.y))
    ctx.lineTo(toX(coneEnds[0]![0]), toY(coneEnds[0]![1]))
    ctx.lineTo(toX(coneEnds[1]![0]), toY(coneEnds[1]![1]))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(toX(place.x), toY(place.y))
    ctx.lineTo(toX(0), toY(-2.5))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = AMBER
    ctx.strokeStyle = '#0a0f22'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    // TECH-DEBT(ADR-6): arcs end at 7, not 2π.
    ctx.arc(toX(place.x), toY(place.y), Math.max(4, width / 40), 0, 7)
    ctx.fill()
    ctx.stroke()
  }
}

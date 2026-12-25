import type { Images } from '../images'
import { ARC_DEG, DEG, clamp, formatPrice, lerp } from '../math'
import type { createScene } from '../scene'
import type { Group, LinkedGeometry, Seat, SeatGroup, SeatState, Section } from '../types'
import { restrictedFrom } from '../venue'
import type { Vec3 } from './project3d'
import type { StageSprites } from './stageSprites'
import { AMBER } from './view'

/** [canvasX, canvasY, pixelsPerMetre] */
export type Projected = [number, number, number]
export type Project = (x: number, y: number, z: number) => Projected

/** The group under the pointer. With failedSeat, the group is the nearest place that fits. */
export interface Ghost {
  group: SeatGroup | null
  failedSeat?: Seat
}

export interface MapInsets {
  left: number
  right: number
  top: number
  bottom: number
}

/** Everything one map frame depends on. */
export interface MapFrame {
  ctx: CanvasRenderingContext2D
  /** CSS pixels. */
  width: number
  height: number
  /** Device pixels per CSS pixel. */
  ratio: number
  project: Project
  /** Pixels per metre at the aim point. */
  scale: number
  /** 0 on the overview, 1 in a section: labels and beams fade by it. */
  zoom: number
  insets: MapInsets
  sectionId: string | null
  hoveredSection: string | null
  selection: Group | null
  ghost: Ghost | null
  groupSize: number
}

/** Where things ended up on the canvas, for hit testing. */
export interface MapHits {
  /** Paths are in device pixels. */
  pit: Path2D
  floors: Map<string, Path2D>
  walls: Map<string, Path2D>
  /** CSS pixels. */
  seats: Map<Seat, Projected>
  labels: { id: string; x: number; y: number; width: number; height: number }[]
}

export interface MapDeps {
  geometry: LinkedGeometry
  scene: ReturnType<typeof createScene>
  images: Images
  sprites: StageSprites
}

const STAGE_X = 11
const ARC_STEPS = 14
const TERRACE_COLORS: Record<string, [string, string]> = {
  1: ['#33426e', '#3e4f80'],
  2: ['#1a4a78', '#20598e'],
  3: ['#3a3478', '#473f8e'],
}

/** Points on a circle around the stage front, from angle a0 to a1 in degrees. */
function arcPoints(radius: number, a0: number, a1: number, z: number, steps: number) {
  const points: Vec3[] = []
  for (let i = 0; i <= steps; i++) {
    const a = lerp(a0, a1, i / steps) / ARC_DEG
    points.push([Math.sin(a) * radius, Math.cos(a) * radius, z])
  }
  return points
}

/** The terrace floor and its back wall, as outlines in metres. */
function sectionOutlines(section: Section): { floor: Vec3[]; wall: Vec3[] } {
  if (section.shape === 'rect') {
    const [x0, x1] = section.x!
    const [y0, y1] = section.y!
    return {
      floor: [
        [x0, y0, 1.8],
        [x1, y0, 1.8],
        [x1, y1, 1.8],
        [x0, y1, 1.8],
      ],
      wall: [
        [x0, y1, 2],
        [x1, y1, 2],
        [x1, y1, 0],
        [x0, y1, 0],
      ],
    }
  }
  const [a0, a1] = section.angle!
  const first = section.rows[0]!
  const last = section.rows[section.rows.length - 1]!
  const back = last.radius! + 0.86
  return {
    floor: [
      ...arcPoints(first.radius!, a0, a1, first.z, ARC_STEPS),
      ...arcPoints(back, a1, a0, last.z, ARC_STEPS),
    ],
    wall: [...arcPoints(back, a0, a1, last.z, ARC_STEPS), ...arcPoints(back, a1, a0, 0, ARC_STEPS)],
  }
}

function labelPosition(section: Section): Vec3 {
  const z = section.bounds.z
  if (section.shape === 'rect') return [(section.x![0] + section.x![1]) / 2, -1.5, z]
  const a = (section.angle![0] + section.angle![1]) / 2 / DEG
  const first = section.rows[0]!.radius!
  const last = section.rows[section.rows.length - 1]!.radius!
  const r = (first + last) / 2 + 0.4
  return [Math.sin(a) * r, Math.cos(a) * r, z]
}

// Draws one frame of the map, from back to front: ground, trees, standing area, stage, crowd,
// terraces with their seats, the selected and hovered groups, tooltip, section labels.
// TECH-DEBT(ADR-6): full circles end at 7, not 2π.
export function createMapRenderer({ geometry, scene, images, sprites }: MapDeps) {
  const { desk, pit } = geometry
  const { pitCrowd, trees } = scene
  const outlines = new Map(geometry.sections.map((s) => [s.id, sectionOutlines(s)]))

  return function drawMap(frame: MapFrame): MapHits {
    const { ctx, width, height, ratio, project, scale, zoom, insets } = frame
    const { sectionId, hoveredSection, selection, ghost } = frame
    const hits: MapHits = {
      pit: new Path2D(),
      floors: new Map(),
      walls: new Map(),
      seats: new Map(),
      labels: [],
    }

    const trace = (path: CanvasPath, points: Vec3[], k = 1) => {
      points.forEach((point, i) => {
        const p = project(...point)
        if (i) path.lineTo(p[0] * k, p[1] * k)
        else path.moveTo(p[0] * k, p[1] * k)
      })
      path.closePath()
    }
    const fillPoly = (points: Vec3[], fill: string | CanvasGradient) => {
      ctx.beginPath()
      trace(ctx, points)
      ctx.fillStyle = fill
      ctx.fill()
    }
    const roundedRect = (x: number, y: number, w: number, h: number, radius: number) => {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius)
      else ctx.rect(x, y, w, h)
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawGround()
    drawPit()
    drawStage()
    drawPitCrowd()
    drawDesk()
    geometry.sections.forEach(drawSection)
    drawSelection()
    drawGhost()
    drawLabels()
    return hits

    function drawGround() {
      ctx.fillStyle = '#040818'
      ctx.fillRect(0, 0, width, height)
      const [x, y] = project(0, 9, 0)
      const glow = ctx.createRadialGradient(x, y, 0, x, y, scale * 62)
      glow.addColorStop(0, '#16306e')
      glow.addColorStop(0.55, '#0b1a42')
      glow.addColorStop(1, '#050a1c')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)
      for (const [a, b, size, shade] of trees) {
        const p = project(a, b, 1)
        const r = size * p[2]
        if (p[0] < -r || p[0] > width + r || p[1] < -r || p[1] > height + r) continue
        ctx.fillStyle = shade < 0.4 ? '#061029' : shade < 0.8 ? '#081432' : '#0b1b40'
        ctx.beginPath()
        ctx.arc(p[0], p[1], r, 0, 7)
        ctx.fill()
      }
    }

    function drawPit() {
      // The apron, then the standing area. The clickable shape also covers the corners by the stage.
      fillPoly([...arcPoints(17.6, -84, 84, 0, 40), [0, -2, 0]], '#0d1d49')
      const arc = arcPoints(14, -78, 78, 0, 40)
      trace(hits.pit, [...arc, [10.9, 0, 0], [-10.9, 0, 0]], ratio)
      ctx.globalAlpha = sectionId && sectionId !== 'P' ? 0.45 : 1
      fillPoly(
        [...arc, [2, 0, 0], [-2, 0, 0]],
        hoveredSection === 'P' && sectionId !== 'P' ? '#1660ff' : '#0A4BE0',
      )
      ctx.globalAlpha = 1
    }

    function drawStage() {
      const floorBack = project(0, -10, 1.5)
      const floorFront = project(0, 0, 1.5)
      const floor = ctx.createLinearGradient(0, floorBack[1], 0, floorFront[1])
      floor.addColorStop(0, '#cfe4ff')
      floor.addColorStop(0.5, '#4a86ff')
      floor.addColorStop(1, '#1546b8')
      fillPoly(
        [
          [-STAGE_X, -10, 1.5],
          [STAGE_X, -10, 1.5],
          [STAGE_X, 0, 1.5],
          [-STAGE_X, 0, 1.5],
        ],
        floor,
      )
      fillPoly(
        [
          [-STAGE_X, 0, 1.5],
          [STAGE_X, 0, 1.5],
          [STAGE_X, 0, 0],
          [-STAGE_X, 0, 0],
        ],
        '#071233',
      )
      const backdrop = images.loaded.stage
      if (backdrop) {
        const a = project(-STAGE_X, -9, 10)
        const b = project(STAGE_X, -9, 10)
        const h = project(-STAGE_X, -9, 1.5)[1] - a[1]
        if (h > 2) ctx.drawImage(backdrop, 2, 2, 1196, 457, a[0], a[1], b[0] - a[0], h)
      }

      const figures = sprites.bandFigures()
      const band: [HTMLCanvasElement, number, number][] = [
        [figures.drum, 0, -7],
        [figures.gtr, -5, -4.2],
        [figures.bass, 5, -4.4],
        [figures.sing, 0, -2.5],
      ]
      for (const [figure, x, y] of band) {
        const feet = project(x, y, 1.5)
        const head = project(x, y, 3.35)
        const h = Math.max(feet[1] - head[1], feet[2] * 0.75) * 1.12
        ctx.drawImage(figure, feet[0] - h * 0.49, feet[1] - h * 0.95, h * 0.98, h)
      }

      const feed = sprites.getScreenFeed()
      for (const screen of geometry.screens) {
        const a = project(screen.x[0], screen.y, screen.z[1])
        const b = project(screen.x[1], screen.y, screen.z[0])
        ctx.fillStyle = '#02050f'
        ctx.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2)
        if (feed) ctx.drawImage(feed, 0, 0, 620, 660, a[0], a[1], b[0] - a[0], b[1] - a[1])
      }

      // The roof frame.
      ctx.strokeStyle = 'rgba(190,212,255,.55)'
      ctx.lineWidth = Math.max(1, scale * 0.05)
      const drawLine = (from: Vec3, to: Vec3) => {
        const p = project(...from)
        const q = project(...to)
        ctx.beginPath()
        ctx.moveTo(p[0], p[1])
        ctx.lineTo(q[0], q[1])
        ctx.stroke()
      }
      for (const y of [0, -9]) drawLine([-11.5, y, 11.4], [11.5, y, 11.4])
      for (let i = 0; i <= 4; i++) {
        drawLine([-11.5 + i * 5.75, 0, 11.4], [-11.5 + i * 5.75, -9, 11.4])
      }
      for (const x of [-11.5, 11.5]) {
        drawLine([x, 0, 0], [x, 0, 11.4])
        drawLine([x, -9, 0], [x, -9, 11.4])
      }

      // Light beams and the glow over the stage.
      ctx.globalCompositeOperation = 'lighter'
      const beams: Vec3[] = [
        [-9, -24, 20],
        [-5, -11, 26],
        [0, 0, 29],
        [5, 11, 26],
        [9, 24, 20],
      ]
      for (const [fromX, toX, toY] of beams) {
        const p = project(fromX, 0, 11)
        const q = project(toX, toY, 3)
        const light = ctx.createLinearGradient(p[0], p[1], q[0], q[1])
        light.addColorStop(0, `rgba(170,205,255,${0.3 * (1 - zoom * 0.75)})`)
        light.addColorStop(1, 'rgba(40,100,255,0)')
        ctx.fillStyle = light
        const w = q[2] * 2.4
        ctx.beginPath()
        ctx.moveTo(p[0] - 1.5, p[1])
        ctx.lineTo(p[0] + 1.5, p[1])
        ctx.lineTo(q[0] + w, q[1])
        ctx.lineTo(q[0] - w, q[1])
        ctx.fill()
      }
      const [x, y] = project(0, -3, 2)
      const radius = scale * 26
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
      glow.addColorStop(0, 'rgba(80,140,255,.42)')
      glow.addColorStop(1, 'rgba(10,40,160,0)')
      ctx.fillStyle = glow
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      ctx.globalCompositeOperation = 'source-over'
    }

    function drawPitCrowd() {
      ctx.fillStyle = sectionId === 'P' ? 'rgba(3,12,48,.72)' : 'rgba(3,12,48,.6)'
      ctx.beginPath()
      for (const person of pitCrowd) {
        const p = project(person.x, person.y, 1.6)
        const r = 0.17 * p[2]
        ctx.moveTo(p[0] + r, p[1])
        ctx.arc(p[0], p[1], r, 0, 7)
      }
      ctx.fill()
      ctx.fillStyle = 'rgba(170,205,255,.6)'
      ctx.beginPath()
      for (const person of pitCrowd) {
        const p = project(person.x, person.y, 1.7)
        const r = 0.08 * p[2]
        ctx.moveTo(p[0] + r, p[1] - r)
        ctx.arc(p[0], p[1] - r, r, 0, 7)
      }
      ctx.fill()
    }

    function drawDesk() {
      const a = project(desk.x[0], desk.y[0], 3)
      const b = project(desk.x[1], desk.y[1], 3)
      fillPoly(
        [
          [desk.x[0], desk.y[1], 3],
          [desk.x[1], desk.y[1], 3],
          [desk.x[1], desk.y[1], 0],
          [desk.x[0], desk.y[1], 0],
        ],
        '#050c24',
      )
      ctx.fillStyle = '#22366f'
      ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1])
      if (scale > 7.5 && b[0] - a[0] > 58) {
        ctx.fillStyle = '#dbe6ff'
        ctx.font = `600 ${clamp(scale * 0.62, 10, 15)}px Archivo, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('Ses masası', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      }
    }

    function drawSection(section: Section) {
      const isActive = sectionId === section.id
      const isDimmed = !!sectionId && !isActive
      const isHovered = hoveredSection === section.id && !isActive && !section.soldOut

      const outline = outlines.get(section.id)!
      const floor = new Path2D()
      const wall = new Path2D()
      trace(floor, outline.floor, ratio)
      trace(wall, outline.wall, ratio)
      hits.floors.set(section.id, floor)
      hits.walls.set(section.id, wall)

      ctx.globalAlpha = isDimmed ? 0.5 : 1
      drawTerrace(section, isHovered, outline.wall)
      drawSeats(section, isDimmed)
      if (isActive && scale > 20) drawRowNumbers(section)
      if (isHovered) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2 * ratio
        ctx.stroke(floor)
        ctx.restore()
      }
    }

    function drawTerrace(section: Section, isHovered: boolean, wall: Vec3[]) {
      const { rows, soldOut } = section
      const [dark, light] = TERRACE_COLORS[section.category]!
      if (section.shape === 'rect') {
        const side = Math.sign(section.x![0])
        const [y0, y1] = section.y!
        rows.forEach((row, i) => {
          const near = Math.abs(row.seats[0]!.x) - 0.42
          const x0 = side * near
          const x1 = side * (near + 0.86)
          fillPoly(
            [
              [x0, y0, row.z],
              [x1, y0, row.z],
              [x1, y1, row.z],
              [x0, y1, row.z],
            ],
            soldOut ? '#16203e' : isHovered || i % 2 ? light : dark,
          )
          fillPoly(
            [
              [x0, y1, row.z],
              [x1, y1, row.z],
              [x1, y1, 0],
              [x0, y1, 0],
            ],
            '#0a1430',
          )
        })
        return
      }
      const [a0, a1] = section.angle!
      rows.forEach((row, i) => {
        const depth = i === rows.length - 1 ? 0.86 : 0.9
        const [even, odd] = soldOut ? ['#141d38', '#18223f'] : [isHovered ? light : dark, light]
        fillPoly(
          [
            ...arcPoints(row.radius!, a0, a1, row.z, ARC_STEPS),
            ...arcPoints(row.radius! + depth, a1, a0, row.z, ARC_STEPS),
          ],
          i % 2 ? odd : even,
        )
      })
      fillPoly(wall, '#0a1533')
    }

    // One path per state, so 2,012 seats need only a few fills.
    function drawSeats(section: Section, isDimmed: boolean) {
      const { color } = section.categoryInfo
      const byState: Record<SeatState, Projected[]> = {
        available: [],
        sold: [],
        restricted: [],
        accessible: [],
      }
      for (const row of section.rows) {
        for (const seat of row.seats) {
          const p = project(seat.x, seat.y, seat.z + 0.1)
          hits.seats.set(seat, p)
          if (p[0] > -20 && p[0] < width + 20 && p[1] > -20 && p[1] < height + 20) {
            byState[seat.state].push(p)
          }
        }
      }
      const traceDots = (points: Projected[], metres: number) => {
        ctx.beginPath()
        for (const [x, y, k] of points) {
          const r = metres * k
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, 6.2832)
        }
      }
      ctx.globalAlpha = isDimmed ? 0.4 : 1
      ctx.fillStyle = section.soldOut ? 'rgba(140,155,195,.22)' : 'rgba(5,10,30,.5)'
      traceDots(byState.sold, scale > 24 ? 0.13 : 0.2)
      ctx.fill()
      ctx.fillStyle = color
      traceDots(byState.available, 0.225)
      ctx.fill()
      // Zoomed in: restricted = half-filled ring, accessible = square with a wheelchair.
      // Shape as well as colour.
      if (scale > 15) {
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(1, scale * 0.045)
        traceDots(byState.restricted, 0.2)
        ctx.stroke()
        ctx.beginPath()
        for (const [x, y, k] of byState.restricted) {
          const r = 0.2 * k
          ctx.moveTo(x, y + r)
          ctx.arc(x, y, r, 1.5708, 4.7124)
          ctx.closePath()
        }
        ctx.fill()
        for (const point of byState.accessible) drawAccessibleSeat(point, color)
      } else {
        ctx.globalAlpha = isDimmed ? 0.25 : 0.55
        traceDots(byState.restricted, 0.2)
        ctx.fill()
        ctx.globalAlpha = isDimmed ? 0.4 : 1
        traceDots(byState.accessible, 0.225)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    function drawAccessibleSeat([x, y, k]: Projected, color: string) {
      const r = 0.235 * k
      ctx.fillStyle = color
      roundedRect(x - r, y - r, 2 * r, 2 * r, r * 0.4)
      ctx.fill()
      if (r <= 5) return
      ctx.strokeStyle = '#0a1a4a'
      ctx.lineWidth = r * 0.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x - r * 0.08, y + r * 0.28, r * 0.38, -0.3, 4.2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x - r * 0.05, y - r * 0.3)
      ctx.lineTo(x, y + r * 0.12)
      ctx.lineTo(x + r * 0.38, y + r * 0.12)
      ctx.lineTo(x + r * 0.52, y + r * 0.55)
      ctx.stroke()
      ctx.fillStyle = '#0a1a4a'
      ctx.beginPath()
      ctx.arc(x - r * 0.08, y - r * 0.62, r * 0.17, 0, 7)
      ctx.fill()
    }

    function drawRowNumbers(section: Section) {
      ctx.fillStyle = 'rgba(215,226,255,.85)'
      ctx.font = `600 ${clamp(scale * 0.33, 10, 14)}px Archivo, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      // Beyond each end of the row, 1.35 seats further along it.
      const drawNumber = (label: number, end: Seat, next: Seat, z: number) => {
        const p = project(end.x + (end.x - next.x) * 1.35, end.y + (end.y - next.y) * 1.35, z)
        ctx.fillText(String(label), p[0], p[1])
      }
      for (const { row, seats, z } of section.rows) {
        drawNumber(row, seats[0]!, seats[1]!, z)
        drawNumber(row, seats[seats.length - 1]!, seats[seats.length - 2]!, z)
      }
    }

    // A group is one capsule over its seats: amber when selected, pale when hovered,
    // outlined when it does not fit.
    function drawCapsule(group: SeatGroup, fill: string, stroke: string, showNumbers: boolean) {
      const points = group.seats.map((seat) => hits.seats.get(seat)!)
      const r = 0.3 * points[0]![2]
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const strokeLine = (color: string, lineWidth: number) => {
        ctx.strokeStyle = color
        ctx.lineWidth = lineWidth
        ctx.beginPath()
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
        // A line without length would not be drawn.
        if (points.length === 1) ctx.lineTo(points[0]![0] + 0.01, points[0]![1])
        ctx.stroke()
      }
      strokeLine(stroke, Math.max(r * 2 + 4, 13))
      strokeLine(fill, Math.max(r * 2, 9))
      if (showNumbers && r > 8) {
        ctx.fillStyle = '#1a1200'
        ctx.font = `700 ${Math.min(14, r * 1.05)}px Archivo, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        group.seats.forEach((seat, i) =>
          ctx.fillText(String(seat.number), points[i]![0], points[i]![1] + 0.5),
        )
      }
    }

    function drawSelection() {
      if (!selection) return
      if (selection.pit) {
        const [x, y, k] = project(selection.x, selection.y, 0.1)
        ctx.fillStyle = 'rgba(255,178,36,.3)'
        ctx.beginPath()
        ctx.arc(x, y, Math.max(16, 1.5 * k), 0, 7)
        ctx.fill()
        ctx.fillStyle = AMBER
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, 7)
        ctx.fill()
        ctx.stroke()
      } else {
        drawCapsule(selection, AMBER, '#fff', true)
      }
      if (selection.y <= 3) return
      // The sight cone, to both ends of the stage front.
      const eye = project(selection.x, selection.y, selection.z + 0.3)
      const left = project(-STAGE_X, 0, 1.5)
      const right = project(STAGE_X, 0, 1.5)
      const cone = ctx.createLinearGradient(eye[0], eye[1], (left[0] + right[0]) / 2, left[1])
      cone.addColorStop(0, 'rgba(255,170,30,.34)')
      cone.addColorStop(1, 'rgba(255,170,30,.05)')
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = cone
      ctx.beginPath()
      ctx.moveTo(eye[0], eye[1])
      ctx.lineTo(left[0], left[1])
      ctx.lineTo(right[0], right[1])
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
    }

    function drawGhost() {
      if (!ghost?.group || ghost.group.key === selection?.key) return
      const { group, failedSeat } = ghost
      drawCapsule(
        group,
        failedSeat ? 'rgba(255,178,36,.25)' : 'rgba(255,214,140,.92)',
        failedSeat ? 'rgba(255,178,36,.9)' : '#fff',
        false,
      )
      const first = group.seats[0]!
      const last = group.seats[group.size - 1]!
      const row = `Sıra ${group.row.row}`
      if (failedSeat) {
        const elsewhere = group.section !== failedSeat.sectionRef ? `, ${group.section.name}` : ''
        drawTooltip(
          failedSeat,
          `${frame.groupSize} koltuk yan yana sığmıyor`,
          `En yakını: ${row}${elsewhere}`,
        )
      } else {
        const numbers = group.size > 1 ? `${first.number}–${last.number}` : first.number
        drawTooltip(
          group.seats[(group.size - 1) >> 1]!,
          `${row}, koltuk ${numbers}`,
          formatPrice(group.total) + (group.visibleShare < 95 ? ' · Kısıtlı görüş' : ''),
        )
      }
    }

    function drawTooltip(seat: Seat, title: string, detail: string) {
      const [seatX, seatY] = hits.seats.get(seat)!
      ctx.font = '600 14px Archivo, sans-serif'
      const w = Math.max(ctx.measureText(title).width, ctx.measureText(detail).width) + 28
      const x = clamp(seatX - w / 2, insets.left + 10, width - insets.right - w - 10)
      // Above the seat, or below it when there is no room.
      const above = seatY - scale * 0.5
      const y = above - 66 < 8 ? seatY + scale * 0.5 + 10 : above - 62
      ctx.fillStyle = '#fff'
      ctx.shadowColor = 'rgba(0,0,0,.4)'
      ctx.shadowBlur = 18
      roundedRect(x, y, w, 54, 12)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = '#0b1020'
      ctx.fillText(title, x + 14, y + 23)
      ctx.font = '500 13px Archivo, sans-serif'
      ctx.fillStyle = '#4a5168'
      ctx.fillText(detail, x + 14, y + 42)
    }

    function drawLabels() {
      const opacity = 1 - zoom
      if (opacity <= 0) return
      const narrow = width - insets.left - insets.right < 700
      const nameFont = `800 ${narrow ? 12 : 16}px Archivo, sans-serif`
      const priceFont = `600 ${narrow ? 10 : 14}px Archivo, sans-serif`
      const extraFont = `600 ${narrow ? 8.5 : 12}px Archivo, sans-serif`
      const extraLine = narrow ? 9 : 18

      const drawLabel = (
        id: string,
        position: Vec3,
        name: string,
        price: string,
        color: string,
        off = false,
        extra: string[] = [],
      ) => {
        const [x, y] = project(...position)
        ctx.globalAlpha = opacity
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = nameFont
        const nameWidth = ctx.measureText(name).width
        ctx.font = priceFont
        const priceWidth = ctx.measureText(price).width
        ctx.font = extraFont
        const extraWidth = Math.max(0, ...extra.map((line) => ctx.measureText(line).width))
        const w = Math.max(
          Math.max(nameWidth, priceWidth) + (narrow ? 7 : 24),
          extraWidth + (narrow ? 4 : 20),
        )
        const base = narrow ? 29 : 46 // name and price
        const h = base + extra.length * extraLine
        const top = y - h / 2
        // A click on a label opens its section, while the label is still easy to see.
        if (opacity > 0.5) {
          hits.labels.push({ id, x: x - w / 2, y: y - h / 2, width: w, height: h })
        }
        ctx.fillStyle = off ? 'rgba(20,28,54,.9)' : 'rgba(4,9,28,.88)'
        roundedRect(x - w / 2, y - h / 2, w, h, narrow ? 7 : 12)
        ctx.fill()
        ctx.strokeStyle = off ? 'rgba(150,165,200,.3)' : color
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = off ? '#9aa6c6' : '#fff'
        ctx.font = nameFont
        ctx.fillText(name, x, top + base * 0.3)
        ctx.fillStyle = off ? '#9aa6c6' : color
        ctx.font = priceFont
        ctx.fillText(price, x, top + base * 0.72)
        ctx.font = extraFont
        extra.forEach((line, i) => ctx.fillText(line, x, top + base + extraLine * (i + 0.3)))
        ctx.globalAlpha = 1
      }

      for (const section of geometry.sections) {
        const side = narrow ? (section.id === 'L' ? 'Sol' : 'Sağ') : section.name
        // Not in the prototype (spec §9, gap 2). On mobile the labels nearly touch, so the line
        // breaks in two and leaves the ₺ to the price above it.
        const price = restrictedFrom(section)
        const full = price && formatPrice(price)
        const extra = !full
          ? []
          : narrow
            ? ['Kısıtlı', `${full.replace(' ₺', '')}'den`]
            : [`Kısıtlı ${full}'den`]
        drawLabel(
          section.id,
          labelPosition(section),
          section.shape === 'rect' ? side : section.id,
          section.soldOut ? 'Tükendi' : formatPrice(section.price),
          section.categoryInfo.color,
          section.soldOut,
          extra,
        )
      }
      drawLabel('P', [0, 6.4, 0], 'Ayakta', formatPrice(pit.price), '#A9CBFF')
    }
  }
}

export type MapRenderer = ReturnType<typeof createMapRenderer>

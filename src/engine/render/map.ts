import { clamp, formatPrice, lerp } from '../math'
import type { createScene } from '../scene'
import type { Group, LinkedGeometry, Seat, SeatGroup, SeatState, Section } from '../types'
import { restrictedFrom } from '../venue'
import type { Vec3 } from './project3d'
import { shiftLabels, type LabelBox } from './labelShift'
import { placeBand } from './band'
import type { StageArt } from './stageArt'
import { coneEnds } from './plan'
import { AMBER, CATEGORY_COLORS, MAP, TERRACE_COLORS, withAlpha } from './palette'
import { BLOOM_STRENGTH, createMapArt, type MapArt } from './mapArt'
import {
  aisleShapes,
  arcPoints,
  labelPosition,
  placeLamps,
  sectionOutlines,
  STAGE_X,
  terraceShape,
} from './mapShapes'
import { BLOOM_PAD, createFinish } from './post'
import { SPRITE_REACH, createSeatSprites } from './seatSprites'
import { CAPS, wordAt, wordSide } from './stageWord'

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

/** On the canvas, in CSS pixels. */
type Box = [x: number, y: number, width: number, height: number]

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
  /** 0 on the overview, 1 in a section: beams and lamps fade by it. */
  zoom: number
  /** The opacity of the labels, 0 to 1. */
  labels: number
  insets: MapInsets
  /** The camera of the whole venue, for the labels that make room for the selection. */
  overview: { project: Project; scale: number }
  sectionId: string | null
  hoveredSection: string | null
  selection: Group | null
  /** 0 to 1 while a new selection grows in. */
  selectionIn: number
  ghost: Ghost | null
  groupSize: number
  suggested?: SuggestedPlaces | null
}

/** The map while the suggestions are open: only where they are, without names and prices. */
export interface SuggestedPlaces {
  groups: readonly Group[]
  /** The opacity of the sight cone of each, 0 to 1. */
  cones: readonly number[]
  /** On the drawn venue, as on desktop. Default: on a flat one, with the word "Sahne". */
  drawn?: boolean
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
  art: StageArt
}

/** What a label on the overview says. */
interface Label {
  id: string
  position: Vec3
  name: string
  price: string
  color: string
  /** Sold out. */
  off?: boolean
  extra?: string | null
}
const NONE: ReturnType<typeof shiftLabels> = new Map()

const PIT_MARK = 11 // px, the radius of the standing point with its edge
const PERSON = 1.85 // metres
/** Pixels per metre. Above it seats are sprites, below it batched paths. */
const SPRITE_SCALE = 20
/** Pixels between a mobile label and the edge of the screen. */
const LABEL_EDGE = 4
const LAMP_REACH = 0.55 // metres
const LAMP_STRENGTH = 0.6 // small practical lights: the stage stays the focal point

/** Stage lamps: [x on the roof, x and y where the beam lands, half width there, colour]. */
const CROWD_BEAMS: [number, number, number, number, keyof typeof MAP.beams][] = [
  [-9, -24, 20, 2.4, 'blue'],
  [-7, -15, 15, 1.7, 'magenta'],
  [-4, -9, 25, 2.2, 'cyan'],
  [0, 0, 29, 2.2, 'key'],
  [4, 9, 25, 2.2, 'cyan'],
  [7, 15, 15, 1.7, 'amber'],
  [9, 24, 20, 2.4, 'blue'],
]
const STAGE_BEAMS: [from: number, to: number, keyof typeof MAP.beams][] = [
  [-10, -6.5, 'blue'],
  [-6, -8, 'cyan'],
  [-3, -1.5, 'amber'],
  [3, 1.5, 'amber'],
  [6, 8, 'cyan'],
  [10, 6.5, 'blue'],
]
// Draws one frame of the map, from back to front: ground, trees, standing area, stage and its
// bloom, crowd, terraces with their seats, vignette and grain, the selected and hovered groups,
// tooltip, section labels.
// TECH-DEBT(ADR-6): full circles end at 7, not 2π.
export function createMapRenderer({ geometry, scene, art: stageArt }: MapDeps) {
  const { desk, pit } = geometry
  const { pitCrowd } = scene
  // Drawn large and soft, so that they overlap; a third of them make the same masses.
  const trees = scene.trees.filter((_, i) => i % 3 === 0)
  const outlines = new Map(geometry.sections.map((s) => [s.id, sectionOutlines(s)]))
  const terraces = new Map(geometry.sections.map((s) => [s.id, terraceShape(s)]))
  const aisles = aisleShapes(geometry.sections)
  const lamps = placeLamps(aisles)
  const band = placeBand(geometry)
  const finish = createFinish()
  const seatSprite = createSeatSprites()
  let art: MapArt | undefined // drawn on first use
  /** The last shifts of the labels. They only change with the selection and the size. */
  let shifted: { key: string; shifts: ReturnType<typeof shiftLabels> } | undefined

  /** [cos, sin] of the turn that points a seat, drawn facing up, at the stage. */
  const turns = new Map<Seat, [number, number]>()
  for (const section of geometry.sections) {
    for (const seat of section.rows.flatMap((row) => row.seats)) {
      const r = Math.hypot(seat.x, seat.y)
      turns.set(
        seat,
        section.shape === 'rect' ? [0, -Math.sign(seat.x)] : [seat.y / r, -seat.x / r],
      )
    }
  }

  return function drawMap(frame: MapFrame): MapHits {
    const { ctx, width, height, ratio, project, scale, zoom, insets } = frame
    const { sectionId, hoveredSection, selection, selectionIn, ghost } = frame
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
    const isOnCanvas = (points: Vec3[]) => {
      if (!zoom) return true // the overview shows everything
      const corners = points.map((point) => project(...point))
      return (
        corners.some(([x]) => x > 0) &&
        corners.some(([x]) => x < width) &&
        corners.some(([, y]) => y > 0) &&
        corners.some(([, y]) => y < height)
      )
    }
    const traceLine = (points: Vec3[]) => {
      points.forEach((point, i) => {
        const p = project(...point)
        if (i) ctx.lineTo(p[0], p[1])
        else ctx.moveTo(p[0], p[1])
      })
    }
    const roundedRect = (x: number, y: number, w: number, h: number, radius: number) => {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius)
      else ctx.rect(x, y, w, h)
    }

    art ??= createMapArt(stageArt)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawGround()
    if (frame.suggested) {
      if (frame.suggested.drawn) drawSuggestedVenue(frame.suggested)
      else drawSuggested(frame.suggested)
      return hits
    }
    drawPit()
    drawStage()
    drawPitCrowd()
    drawDesk()
    geometry.sections.forEach((section, i) => {
      if (section.tier !== geometry.sections[i - 1]?.tier) drawStairs(section.tier)
      drawSection(section)
    })
    drawLamps()
    finish(ctx, Math.round(width * ratio), Math.round(height * ratio))
    drawSelection()
    drawGhost()
    drawLabels()
    return hits

    function drawGround() {
      // One solid colour first: the GPU then drops the last frame instead of loading it.
      ctx.fillStyle = MAP.groundGlow[1]
      ctx.fillRect(0, 0, width, height)
      // A gradient and not a still picture: enlarged, that would show its pixels as squares.
      const [x, y] = project(0, 9, 0)
      const glow = ctx.createRadialGradient(x, y, 0, x, y, scale * 62)
      MAP.groundGlow.forEach((color, i) => glow.addColorStop(i, color))
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)
      for (const [a, b, size, shade] of trees) {
        const p = project(a, b, 1)
        const r = size * p[2] * 3
        if (p[0] < -r || p[0] > width + r || p[1] < -r || p[1] > height + r) continue
        const tree = art!.trees[shade < 0.4 ? 0 : shade < 0.8 ? 1 : 2]!
        ctx.drawImage(tree, p[0] - r, p[1] - r, r * 2, r * 2)
      }
      // The paved ring that the terraces stand on.
      fillPoly(
        [...arcPoints(37.4, -78, 78, 0, 40), ...arcPoints(16, 78, -78, 0, 40)],
        MAP.concourse,
      )
    }

    function drawSuggested({ groups, cones }: SuggestedPlaces) {
      fillPoly([...arcPoints(14, -78, 78, 0, 40), [2, 0, 0], [-2, 0, 0]], MAP.suggestPit)
      for (const section of geometry.sections) drawSuggestedRows(section, groups)

      const corners: Vec3[] = [
        [-STAGE_X, -10, 1.5],
        [STAGE_X, -10, 1.5],
        [STAGE_X, 0, 1.5],
        [-STAGE_X, 0, 1.5],
      ]
      const [x, y, k] = project(0, -5, 1.5)
      const light = ctx.createRadialGradient(x, y, 0, x, y, k * 12)
      MAP.suggestStage.forEach((color, i) => light.addColorStop(i, color))
      fillPoly(corners, light)
      drawCones(groups, cones)

      // Over the cone.
      ctx.fillStyle = MAP.suggestStageText
      const size = clamp(k * 3.6, 12, 16)
      ctx.font = `700 ${size}px Archivo, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      // It changes its place with the cones, so that no line of a cone crosses it.
      const box: [number, number] = [ctx.measureText('Sahne').width, size * CAPS]
      const shares = { [-1]: 0, 0: 1, 1: 0 }
      groups.forEach((group, i) => {
        const side = wordSide(group)
        if (!side) return
        shares[side] += cones[i] ?? 0
        shares[0] -= cones[i] ?? 0
      })
      for (const side of [-1, 0, 1] as const) {
        const share = clamp(shares[side], 0, 1)
        if (!share) continue
        ctx.globalAlpha = share
        ctx.fillText('Sahne', ...wordAt(side, project, box))
      }
      ctx.globalAlpha = 1
    }

    /** The venue as always, but only the suggested blocks have a colour, and no block has seats. */
    function drawSuggestedVenue({ groups, cones }: SuggestedPlaces) {
      drawPit()
      drawStage()
      drawPitCrowd()
      drawDesk()
      geometry.sections.forEach((section, i) => {
        if (section.tier !== geometry.sections[i - 1]?.tier) drawStairs(section.tier)
        drawSuggestedRows(section, groups)
        drawWalls(section, outlines.get(section.id)!.wall)
      })
      drawLamps()
      finish(ctx, Math.round(width * ratio), Math.round(height * ratio))
      drawCones(groups, cones)
    }

    function drawSuggestedRows(section: Section, groups: readonly Group[]) {
      const { rows, edges } = terraces.get(section.id)!
      const isChosen = groups.some((group) => group.section.id === section.id)
      const color = isChosen ? CATEGORY_COLORS[section.category]! : MAP.suggestDim
      for (const row of rows) fillPoly(row, color)
      ctx.beginPath()
      edges.slice(1).forEach(traceLine)
      ctx.lineWidth = Math.max(0.6, scale * 0.08)
      ctx.strokeStyle = MAP.suggestRow
      ctx.stroke()
    }

    function drawCones(groups: readonly Group[], cones: readonly number[]) {
      groups.forEach((group, i) => {
        if (!cones[i]) return
        const [a, b] = coneEnds(group)
        ctx.globalAlpha = cones[i]
        ctx.beginPath()
        trace(ctx, [
          [group.x, group.y, group.z],
          [...a, 1.5],
          [...b, 1.5],
        ])
        ctx.fillStyle = MAP.suggestCone
        ctx.fill()
        ctx.strokeStyle = AMBER
        ctx.lineWidth = 1.4
        ctx.stroke()
      })
      ctx.globalAlpha = 1
    }

    function drawPit() {
      // The apron, then the standing area. The clickable shape also covers the corners by the stage.
      fillPoly([...arcPoints(17.6, -84, 84, 0, 40), [0, -2, 0]], MAP.apron)
      const arc = arcPoints(14, -78, 78, 0, 40)
      trace(hits.pit, [...arc, [10.9, 0, 0], [-10.9, 0, 0]], ratio)
      ctx.globalAlpha = sectionId && sectionId !== 'P' ? 0.45 : 1
      // Lit from the stage: brighter at the front.
      const floor = ctx.createLinearGradient(0, project(0, 0, 0)[1], 0, project(0, 14, 0)[1])
      const colors = hoveredSection === 'P' && sectionId !== 'P' ? MAP.pitHover : MAP.pit
      colors.forEach((color, i) => floor.addColorStop([0, 0.55, 1][i]!, color))
      fillPoly([...arc, [2, 0, 0], [-2, 0, 0]], floor)
      ctx.globalAlpha = 1
    }

    function drawStage() {
      const stageVisible = isOnCanvas([
        [-19, -10, 0],
        [19, -10, 11.4],
        [-19, 0, 0],
        [19, 0, 11.4],
      ])
      const [keyX, keyY, keyScale] = project(0, -5, 1.5)
      const floor = ctx.createRadialGradient(keyX, keyY, 0, keyX, keyY, keyScale * 12)
      MAP.stageFloor.forEach((color, i) => floor.addColorStop([0, 0.3, 0.72, 1][i]!, color))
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
        MAP.stageFront,
      )
      const wall: Box = (() => {
        const a = project(-STAGE_X, -9, 10)
        const b = project(STAGE_X, -9, 10)
        return [a[0], a[1], b[0] - a[0], project(-STAGE_X, -9, 1.5)[1] - a[1]]
      })()
      if (wall[3] > 2) ctx.drawImage(art!.wall, ...wall)

      const drawMember = stageArt.band()
      for (const { role, x, y, z } of band) {
        const feet = project(x, y, z)
        const head = project(x, y, z + PERSON)
        // Seen from above a person is short, so they are kept at least three quarters of their height.
        const metre = Math.max((feet[1] - head[1]) / PERSON, feet[2] * 0.4)
        drawMember?.(ctx, role, feet[0], feet[1], metre)
      }

      const screens = geometry.screens.map((screen): Box => {
        const a = project(screen.x[0], screen.y, screen.z[1])
        const b = project(screen.x[1], screen.y, screen.z[0])
        return [a[0], a[1], b[0] - a[0], b[1] - a[1]]
      })
      for (const [x, y, w, h] of screens) {
        ctx.fillStyle = MAP.screenFrame
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
        ctx.drawImage(art!.feed, x, y, w, h)
      }

      // The roof frame.
      ctx.strokeStyle = MAP.roof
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

      // Beams and the glow over the stage.
      ctx.globalCompositeOperation = 'lighter'
      const drawBeam = (p: Projected, q: Projected, w: number, rgb: string, alpha: number) => {
        const light = ctx.createLinearGradient(p[0], p[1], q[0], q[1])
        light.addColorStop(0, withAlpha(rgb, alpha))
        light.addColorStop(0.4, withAlpha(rgb, alpha * 0.4))
        light.addColorStop(1, withAlpha(rgb, 0))
        ctx.fillStyle = light
        ctx.beginPath()
        ctx.moveTo(p[0] - 1.5, p[1])
        ctx.lineTo(p[0] + 1.5, p[1])
        ctx.lineTo(q[0] + w, q[1])
        ctx.lineTo(q[0] - w, q[1])
        ctx.fill()
      }
      const strength = 1 - zoom * 0.75
      for (const [from, to, color] of STAGE_BEAMS) {
        const end = project(to, -4, 1.5)
        drawBeam(project(from, -8, 11), end, end[2] * 1.3, MAP.beams[color], 0.55 * strength)
      }
      for (const [from, toX, toY, w, color] of CROWD_BEAMS) {
        const end = project(toX, toY, 3)
        drawBeam(project(from, 0, 11), end, end[2] * w, MAP.beams[color], 0.42 * strength)
      }
      if (stageVisible) {
        const [x, y, k] = project(0, -3, 2)
        const r = 14 * k
        ctx.drawImage(art!.stageGlow, x - r, y - r, 2 * r, 2 * r)
      }

      // Bloom, on the stage, the LED wall and the side screens only.
      const addBloom = (bloom: HTMLCanvasElement | undefined, [x, y, w, h]: Box) => {
        if (!bloom || h < 2) return
        const [fullWidth, fullHeight] = [w / (1 - 2 * BLOOM_PAD), h / (1 - 2 * BLOOM_PAD)]
        ctx.drawImage(
          bloom,
          x - fullWidth * BLOOM_PAD,
          y - fullHeight * BLOOM_PAD,
          fullWidth,
          fullHeight,
        )
      }
      if (stageVisible) {
        ctx.globalAlpha = BLOOM_STRENGTH
        addBloom(art!.wallBloom, wall)
        for (const screen of screens) addBloom(art!.feedBloom, screen)
        ctx.globalAlpha = 1
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    // Stairs in the aisles of one tier, with a lit edge on every step, and the wall behind them.
    function drawStairs(tier: string) {
      ctx.globalAlpha = sectionId ? 0.6 : 1
      for (const aisle of aisles) {
        if (aisle.tier !== tier || !isOnCanvas(aisle.floor)) continue
        fillPoly(aisle.wall, MAP.wall[1])
        fillPoly(aisle.floor, MAP.stairs)
        ctx.beginPath()
        // On a phone's overview the steps are 2 px apart, so every other one is left out.
        aisle.steps.forEach((step, i) => (scale > 10 || i % 2 === 0) && traceLine(step))
        ctx.strokeStyle = MAP.stairEdge
        ctx.lineWidth = Math.max(0.6, scale * 0.05)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    function drawLamps() {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = LAMP_STRENGTH * (1 - zoom * 0.4)
      for (const lamp of lamps) {
        const [x, y, k] = project(...lamp)
        const r = Math.min(LAMP_REACH * k, 15)
        if (x < -r || x > width + r || y < -r || y > height + r) continue
        ctx.drawImage(art!.lamp, x - r, y - r, 2 * r, 2 * r)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    function drawPitCrowd() {
      ctx.fillStyle = sectionId === 'P' ? MAP.crowdOpen : MAP.crowd
      ctx.beginPath()
      for (const person of pitCrowd) {
        const p = project(person.x, person.y, 1.6)
        const r = 0.17 * p[2]
        ctx.moveTo(p[0] + r, p[1])
        ctx.arc(p[0], p[1], r, 0, 7)
      }
      ctx.fill()
      ctx.fillStyle = MAP.crowdLight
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
        MAP.deskSide,
      )
      // The working light under the canopy, then the canopy with its pale edge.
      const [left, under] = project(desk.x[0], desk.y[1], 2.5)
      const right = project(desk.x[1], desk.y[1], 2.5)[0]
      const lit = project(0, desk.y[1], 1.5)[1] - under
      if (lit > 0) {
        const light = ctx.createLinearGradient(0, under, 0, under + lit)
        light.addColorStop(0, MAP.deskLight)
        light.addColorStop(1, 'rgba(255,170,76,0)')
        ctx.fillStyle = light
        ctx.fillRect(left + scale * 0.25, under, right - left - scale * 0.5, lit)
      }
      ctx.fillStyle = MAP.deskTop
      ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1])
      ctx.strokeStyle = MAP.deskEdge
      ctx.lineWidth = Math.max(1, scale * 0.06)
      ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1])
      if (scale > 7.5 && b[0] - a[0] > 58 && !frame.suggested) {
        ctx.fillStyle = MAP.deskText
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

      // Outside the canvas there is nothing to draw, but every seat still needs its position.
      const isVisible = isOnCanvas([...outline.floor, ...outline.wall])
      ctx.globalAlpha = isDimmed ? 0.5 : 1
      if (isVisible) drawTerrace(section, isHovered, outline.wall)
      drawSeats(section, isDimmed)
      if (!isVisible) return
      if (isActive && scale > 20) drawRowNumbers(section)
      if (isHovered) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.strokeStyle = MAP.sectionHover
        ctx.lineWidth = 2 * ratio
        ctx.stroke(floor)
        ctx.restore()
      }
    }

    function drawTerrace(section: Section, isHovered: boolean, wall: Vec3[]) {
      const shape = terraces.get(section.id)!
      const [dark, light] = section.soldOut ? MAP.soldRows : TERRACE_COLORS[section.category]!
      shape.rows.forEach((row, i) => {
        fillPoly(row, isHovered || i % 2 ? light : dark)
        if (shape.ends[i]) fillPoly(shape.ends[i], MAP.wall[1])
      })
      // The front edge of every row catches the stage light.
      ctx.beginPath()
      shape.edges.forEach(traceLine)
      ctx.strokeStyle = MAP.stepEdge
      ctx.lineWidth = Math.max(0.6, scale * 0.04)
      ctx.stroke()
      if (shape.back.length) drawBackWall(section, wall)
    }

    /** The walls without the rows: the ends of a side section, or the wall behind a curved one. */
    function drawWalls(section: Section, wall: Vec3[]) {
      const { ends, back } = terraces.get(section.id)!
      for (const end of ends) fillPoly(end, MAP.wall[1])
      if (back.length) drawBackWall(section, wall)
    }

    function drawBackWall(section: Section, wall: Vec3[]) {
      const { x0, x1, y1 } = section.bounds
      const high = project((x0 + x1) / 2, y1, section.rows[section.rows.length - 1]!.z)[1]
      const low = project((x0 + x1) / 2, y1, 0)[1]
      const face = ctx.createLinearGradient(0, high, 0, low)
      face.addColorStop(0, MAP.wall[0])
      face.addColorStop(1, MAP.wall[1])
      fillPoly(wall, face)
      ctx.beginPath()
      traceLine(terraces.get(section.id)!.back)
      ctx.strokeStyle = MAP.wallEdge
      ctx.lineWidth = Math.max(0.8, scale * 0.06)
      ctx.stroke()
    }

    // In the open section a seat is a sprite. On the overview it is a few pixels wide, and 2,012 of
    // them are a few batched paths, as are the dimmed sections around an open one. Shape carries the state in both: pan and back = free, half-filled ring =
    // restricted, square with a wheelchair = accessible, folded bar = sold.
    function drawSeats(section: Section, isDimmed: boolean) {
      const color = CATEGORY_COLORS[section.category]!
      const byState: Record<SeatState, [Seat, Projected][]> = {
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
            byState[seat.state].push([seat, p])
          }
        }
      }
      ctx.globalAlpha = isDimmed ? 0.4 : 1
      if (scale > SPRITE_SCALE && !isDimmed) {
        for (const kind of ['sold', 'available', 'restricted'] as const) {
          for (const [seat, [x, y, k]] of byState[kind]) {
            const r = SPRITE_REACH * k * ratio
            const [cos, sin] = turns.get(seat)!
            ctx.setTransform(cos, sin, -sin, cos, x * ratio, y * ratio)
            const sprite = seatSprite(kind, section.category, 2 * r)
            if (kind === 'sold') {
              // A folded seat fills only the back half of its sprite.
              const half = sprite.height / 2
              ctx.drawImage(sprite, 0, half, sprite.width, half, -r, 0, 2 * r, r)
            } else {
              ctx.drawImage(sprite, -r, -r, 2 * r, 2 * r)
            }
          }
        }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
        for (const [, point] of byState.accessible) drawAccessibleSeat(point, color)
        ctx.globalAlpha = 1
        return
      }

      /** A box in the seat's own directions, in metres; y points to its back. */
      const traceBoxes = (
        seats: [Seat, Projected][],
        halfWidth: number,
        front: number,
        back: number,
      ) => {
        ctx.beginPath()
        for (const [seat, [x, y, k]] of seats) {
          const [cos, sin] = turns.get(seat)!
          const wx = halfWidth * k * cos
          const wy = halfWidth * k * sin
          const [fx, fy] = [-front * k * sin, front * k * cos]
          const [bx, by] = [-back * k * sin, back * k * cos]
          ctx.moveTo(x - wx + fx, y - wy + fy)
          ctx.lineTo(x + wx + fx, y + wy + fy)
          ctx.lineTo(x + wx + bx, y + wy + by)
          ctx.lineTo(x - wx + bx, y - wy + by)
        }
      }
      const isTiny = scale < 10
      ctx.fillStyle = MAP.seatSoldEdge
      traceBoxes(byState.sold, 0.18, 0.04, isTiny ? 0.2 : 0.16)
      ctx.fill()
      ctx.fillStyle = color
      traceBoxes(byState.available, 0.21, -0.22, 0.22)
      ctx.fill()
      if (!isTiny) {
        ctx.fillStyle = MAP.seatSeam
        traceBoxes(byState.available, 0.21, 0.06, 0.11)
        ctx.fill()
        if (scale > SPRITE_SCALE) {
          ctx.fillStyle = MAP.seatLight
          traceBoxes(byState.available, 0.21, 0.11, 0.15)
          ctx.fill()
        }
      }

      const traceDots = (seats: [Seat, Projected][], metres: number) => {
        ctx.beginPath()
        for (const [, [x, y, k]] of seats) {
          const r = metres * k
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, 6.2832)
        }
      }
      ctx.fillStyle = color
      if (scale > 15) {
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(1, scale * 0.045)
        traceDots(byState.restricted, 0.2)
        ctx.stroke()
        ctx.beginPath()
        for (const [, [x, y, k]] of byState.restricted) {
          const r = 0.2 * k
          ctx.moveTo(x, y + r)
          ctx.arc(x, y, r, 1.5708, 4.7124)
          ctx.closePath()
        }
        ctx.fill()
        for (const [, point] of byState.accessible) drawAccessibleSeat(point, color)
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
      ctx.strokeStyle = MAP.accessible
      ctx.lineWidth = r * 0.16
      ctx.stroke()
      ctx.strokeStyle = MAP.wheelchair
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
      ctx.fillStyle = MAP.wheelchair
      ctx.beginPath()
      ctx.arc(x - r * 0.08, y - r * 0.62, r * 0.17, 0, 7)
      ctx.fill()
    }

    function drawRowNumbers(section: Section) {
      ctx.fillStyle = MAP.rowNumber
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
      // Amber is as light as the seats, so a dark outline sets the group apart (spec §9).
      strokeLine(MAP.selectionOutline, Math.max(r * 2 + 9, 18))
      strokeLine(stroke, Math.max(r * 2 + 4, 13))
      strokeLine(fill, Math.max(r * 2, 9))
      if (showNumbers && r > 8) {
        ctx.fillStyle = MAP.seatNumber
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
      ctx.save()
      ctx.globalAlpha = selectionIn
      if (selectionIn < 1) {
        const [x, y] = project(selection.x, selection.y, selection.pit ? 0.1 : selection.z)
        const size = 0.7 + 0.3 * selectionIn
        ctx.translate(x, y)
        ctx.scale(size, size)
        ctx.translate(-x, -y)
      }
      drawSelected(selection)
      ctx.restore()
    }

    function drawSelected(selection: Group) {
      if (selection.pit) {
        const [x, y, k] = project(selection.x, selection.y, 0.1)
        ctx.fillStyle = MAP.pitHalo
        ctx.beginPath()
        ctx.arc(x, y, Math.max(16, 1.5 * k), 0, 7)
        ctx.fill()
        ctx.fillStyle = AMBER
        ctx.strokeStyle = MAP.selectionEdge
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, 7)
        ctx.fill()
        ctx.stroke()
      } else {
        drawCapsule(selection, AMBER, MAP.selectionEdge, true)
      }
      if (selection.y <= 3) return
      // The sight cone, to both ends of the stage front.
      const eye = project(selection.x, selection.y, selection.z + 0.3)
      const left = project(-STAGE_X, 0, 1.5)
      const right = project(STAGE_X, 0, 1.5)
      const cone = ctx.createLinearGradient(eye[0], eye[1], (left[0] + right[0]) / 2, left[1])
      cone.addColorStop(0, MAP.cone[0])
      cone.addColorStop(1, MAP.cone[1])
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
        failedSeat ? MAP.ghostFailed : MAP.ghost,
        failedSeat ? MAP.ghostFailedEdge : MAP.ghostEdge,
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
      ctx.fillStyle = MAP.tooltip
      ctx.shadowColor = MAP.tooltipShadow
      ctx.shadowBlur = 18
      roundedRect(x, y, w, 54, 12)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = MAP.tooltipTitle
      ctx.fillText(title, x + 14, y + 23)
      ctx.font = '500 13px Archivo, sans-serif'
      ctx.fillStyle = MAP.tooltipDetail
      ctx.fillText(detail, x + 14, y + 42)
    }

    function drawLabels() {
      const opacity = frame.labels
      if (opacity <= 0) return
      const narrow = width - insets.left - insets.right < 700
      const small = width < 360
      const nameFont = `800 ${small ? 12 : narrow ? 13 : 16}px Archivo, sans-serif`
      const priceFont = `600 ${small ? 10 : narrow ? 11 : 14}px Archivo, sans-serif`
      const extraFont = `600 ${small ? 10 : narrow ? 10.5 : 12}px Archivo, sans-serif`
      const extraLine = small ? 11 : narrow ? 12 : 18
      const sign = narrow ? 10 : 0 // room for the ◐ before a restricted price

      const base = small ? 27 : narrow ? 30 : 46 // name and price

      const boxOf = ({ id, position, name, price, extra }: Label, to: Project, zoomed: number) => {
        const [centre, y] = to(...position)
        ctx.font = nameFont
        const nameWidth = ctx.measureText(name).width
        ctx.font = priceFont
        const priceWidth = ctx.measureText(price).width
        ctx.font = extraFont
        const extraWidth = extra ? ctx.measureText(extra).width + sign : 0
        const w = Math.max(
          Math.max(nameWidth, priceWidth) + (narrow ? 7 : 24),
          extraWidth + (narrow ? 7 : 20),
        )
        // On a phone the venue may be wider than the screen; its labels never are.
        // Zoomed in, they leave it with their section.
        const inside = clamp(centre, w / 2 + LABEL_EDGE, width - w / 2 - LABEL_EDGE)
        const x = narrow ? lerp(inside, centre, zoomed) : centre
        const h = base + (extra ? extraLine : 0)
        return { id, x: x - w / 2, y: y - h / 2, width: w, height: h, middle: x, extraWidth }
      }

      const drawLabel = (label: Label) => {
        const { id, name, price, color, off, extra } = label
        const box = boxOf(label, project, zoom)
        const [dx, dy] = shifts.get(id) ?? [0, 0]
        const further = scale / frame.overview.scale
        const { width: w, height: h, extraWidth } = box
        const x = box.middle + dx * further
        const top = box.y + dy * further
        ctx.globalAlpha = opacity
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        // A click on a label opens its section, while the label is still easy to see.
        if (opacity > 0.5) {
          hits.labels.push({ id, x: x - w / 2, y: top, width: w, height: h })
        }
        ctx.fillStyle = off ? MAP.labelOff : MAP.label
        roundedRect(x - w / 2, top, w, h, narrow ? 7 : 12)
        ctx.fill()
        ctx.strokeStyle = off ? MAP.labelOffEdge : color
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = off ? MAP.labelOffText : MAP.labelText
        ctx.font = nameFont
        ctx.fillText(name, x, top + base * 0.3)
        ctx.fillStyle = off ? MAP.labelOffText : color
        ctx.font = priceFont
        ctx.fillText(price, x, top + base * 0.72)
        ctx.font = extraFont
        if (extra) {
          const lineY = top + base + extraLine * 0.3
          ctx.fillText(extra, x + sign / 2, lineY)
          if (sign) drawHalfRing(x - extraWidth / 2 + 3.5, lineY - 0.5, 3.5)
        }
        ctx.globalAlpha = 1
      }

      /** ◐, as the restricted seats and the legend show it. Archivo has no such character. */
      const drawHalfRing = (x: number, y: number, r: number) => {
        ctx.lineWidth = 1
        ctx.strokeStyle = ctx.fillStyle
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 2 * Math.PI)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x, y, r, Math.PI / 2, 1.5 * Math.PI)
        ctx.fill()
      }

      const all = geometry.sections.map((section): Label => {
        const side = narrow ? (section.id === 'L' ? 'Sol' : 'Sağ') : section.name
        // Not in the prototype (spec §9, gap 2). On mobile the labels nearly touch, so ◐ stands for
        // the words, and the ₺ is on the price above it (docs/v1.2-design.md).
        const price = restrictedFrom(section)
        const full = price && formatPrice(price)
        const extra = full ? (narrow ? full.replace(' ₺', '') : `Kısıtlı ${full}'den`) : null
        return {
          id: section.id,
          position: labelPosition(section, narrow),
          name: section.shape === 'rect' ? side : section.id,
          price: section.soldOut ? 'Tükendi' : formatPrice(section.price),
          color: CATEGORY_COLORS[section.category]!,
          off: section.soldOut,
          extra,
        }
      })
      all.push({
        id: 'P',
        position: [0, 6.4, 0],
        name: 'Ayakta',
        price: formatPrice(pit.price),
        color: MAP.pitLabel,
      })
      const shifts = selection
        ? shiftsFor(selection, (to) => all.map((l) => boxOf(l, to, 0)))
        : NONE
      all.forEach(drawLabel)
    }

    /** Counted on the whole venue, so that a label keeps its side of the seat while the map moves. */
    function shiftsFor(selection: Group, boxesOn: (project: Project) => LabelBox[]) {
      const { project } = frame.overview
      const boxes = boxesOn(project)
      const key = JSON.stringify([selection.key, selection.x, selection.y, boxes, insets])
      if (shifted?.key === key) return shifted.shifts
      const spots = selection.pit
        ? [[...project(selection.x, selection.y, 0.1).slice(0, 2), PIT_MARK] as Projected]
        : selection.seats.map((seat): Projected => {
            const [x, y, k] = project(seat.x, seat.y, seat.z)
            return [x, y, Math.max(0.3 * k + 4.5, 9)] // as drawCapsule
          })
      const shifts = shiftLabels(
        boxes,
        spots.map(([x, y, radius]) => ({ x, y, radius: radius + 2 })),
        {
          left: insets.left,
          right: width - insets.right,
          top: insets.top,
          bottom: height - insets.bottom,
        },
      )
      shifted = { key, shifts }
      return shifts
    }
  }
}

export type MapRenderer = ReturnType<typeof createMapRenderer>

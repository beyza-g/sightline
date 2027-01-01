// The still shapes of the map, in metres. They are made once, and projected in every frame.
import { ARC_DEG, DEG, lerp } from '../math'
import type { Row, Section } from '../types'
import type { Vec3 } from './project3d'

const ARC_STEPS = 14
const ROW_DEPTH = 0.86 // of the last row; the others reach under the next one

/** Half the width of the stage, in metres. */
export const STAGE_X = 11

/** Points on a circle around the stage front, from angle a0 to a1 in degrees. */
export function arcPoints(radius: number, a0: number, a1: number, z: number, steps: number) {
  const points: Vec3[] = []
  for (let i = 0; i <= steps; i++) {
    const a = lerp(a0, a1, i / steps) / ARC_DEG
    points.push([Math.sin(a) * radius, Math.cos(a) * radius, z])
  }
  return points
}

/** The terrace floor and its back wall, as outlines in metres. */
export function sectionOutlines(section: Section): { floor: Vec3[]; wall: Vec3[] } {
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

/**
 * Phones only: degrees along the block and metres towards the back, for labels that would cover a
 * neighbour's price. The right side mirrors the left.
 */
const NARROW_SHIFT: Record<string, [degrees: number, metres: number]> = {
  A: [-6, -0.5],
  E: [6, -0.5],
  B: [0, -1],
  D: [0, -1],
  F: [6, 0.5],
  K: [-6, 0.5],
  G: [0, 1],
  J: [0, 1],
}

export function labelPosition(section: Section, narrow = false): Vec3 {
  const z = section.bounds.z
  if (section.shape === 'rect') return [(section.x![0] + section.x![1]) / 2, -1.5, z]
  const [degrees, metres] = (narrow && NARROW_SHIFT[section.id]) || [0, 0]
  const a = ((section.angle![0] + section.angle![1]) / 2 + degrees) / DEG
  const first = section.rows[0]!.radius!
  const last = section.rows[section.rows.length - 1]!.radius!
  const r = (first + last) / 2 + 0.4 + metres
  return [Math.sin(a) * r, Math.cos(a) * r, z]
}

/** What a terrace is painted from: rows from front to back, their front edges, and the walls. */
export interface TerraceShape {
  rows: Vec3[][]
  edges: Vec3[][]
  /** The end of each row of a side section. Curved sections have one wall, in their outline. */
  ends: Vec3[][]
  /** The top of the back wall. */
  back: Vec3[]
}

export function terraceShape(section: Section): TerraceShape {
  const { rows } = section
  if (section.shape === 'rect') {
    const side = Math.sign(section.x![0])
    const [y0, y1] = section.y!
    const spans = rows.map(({ seats, z }) => {
      const near = Math.abs(seats[0]!.x) - 0.42
      return { x0: side * near, x1: side * (near + ROW_DEPTH), z }
    })
    return {
      rows: spans.map(({ x0, x1, z }) => [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ]),
      edges: spans.map(({ x0, z }) => [
        [x0, y0, z],
        [x0, y1, z],
      ]),
      ends: spans.map(({ x0, x1, z }) => [
        [x0, y1, z],
        [x1, y1, z],
        [x1, y1, 0],
        [x0, y1, 0],
      ]),
      back: [],
    }
  }
  const [a0, a1] = section.angle!
  const last = rows[rows.length - 1]!
  return {
    rows: rows.map((row) => [
      ...arcPoints(row.radius!, a0, a1, row.z, ARC_STEPS),
      ...arcPoints(row.radius! + (row === last ? ROW_DEPTH : 0.9), a1, a0, row.z, ARC_STEPS),
    ]),
    edges: rows.map((row) => arcPoints(row.radius!, a0, a1, row.z, ARC_STEPS)),
    ends: [],
    back: arcPoints(last.radius! + ROW_DEPTH, a0, a1, last.z, ARC_STEPS),
  }
}

export interface AisleShape {
  tier: string
  /** Degrees. */
  middle: number
  first: Row
  floor: Vec3[]
  wall: Vec3[]
  /** Front edges, two to a row. */
  steps: Vec3[][]
}

/** The stairs of the curved tiers, between neighbouring sections. */
export function aisleShapes(sections: Section[]): AisleShape[] {
  const curved = sections.filter((section) => section.shape !== 'rect')
  return curved.flatMap((section, i) => {
    const next = curved[i + 1]
    if (!next || next.tier !== section.tier) return []
    const { rows, tier } = section
    const [a0, a1] = [section.angle![1], next.angle![0]]
    const first = rows[0]!
    const last = rows[rows.length - 1]!
    const back = last.radius! + ROW_DEPTH
    return [
      {
        tier,
        middle: (a0 + a1) / 2,
        first,
        floor: [
          ...arcPoints(first.radius!, a0, a1, first.z, 2),
          ...arcPoints(back, a1, a0, last.z, 2),
        ],
        wall: [...arcPoints(back, a0, a1, last.z, 2), ...arcPoints(back, a1, a0, 0, 2)],
        steps: rows.flatMap(({ radius, z }) =>
          [0, 0.5].map((half) =>
            arcPoints(radius! + half * 0.85, a0 + 0.35, a1 - 0.35, z + half * 0.42, 2),
          ),
        ),
      },
    ]
  })
}

/** Warm lamps: at the foot of every other stair, the same on both sides, and along the outer wall. */
export function placeLamps(aisles: ReturnType<typeof aisleShapes>): Vec3[] {
  const lit = aisles.filter((aisle) => {
    const tier = aisles.filter((other) => other.tier === aisle.tier)
    const i = tier.indexOf(aisle)
    return Math.min(i, tier.length - 1 - i) % 2 === 0
  })
  const lamps = lit.map(({ middle, first }) => {
    const a = middle / ARC_DEG
    const r = first.radius! - 0.5
    return [Math.sin(a) * r, Math.cos(a) * r, first.z] as Vec3
  })
  for (let a = -72; a <= 72; a += 16) {
    lamps.push([Math.sin(a / ARC_DEG) * 35.7, Math.cos(a / ARC_DEG) * 35.7, 2.6])
  }
  return lamps
}

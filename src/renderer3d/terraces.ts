// The terraces: every row is a real step, nearly as dark as the flat shape of the 2D view.
import { Mesh, type Material } from 'three'

import type { LinkedGeometry, Section } from '@/engine'
import { arcPoints } from '@/engine/render/mapShapes'
import { SCENE, VIEW } from '@/engine/render/palette'
import type { Vec3 } from '@/engine/render/project3d'
import { MeshBuilder } from './builder'
import { ORDER } from './order'

const ARC_STEPS = 14
const LAST_ROW = 0.86 // metres, as on the map
const SIDE_FRONT = 0.42 // from the seats of a side section to the edge of their row

/** One step of a terrace, from its front edge to that of the next. */
interface Step {
  from: number
  to: number
  z: number
  /** The floor in front of it. */
  below: number
}
type Colors = readonly [floor: string, front: string]

const stepsOf = (edges: { at: number; z: number }[]): Step[] =>
  edges.map(({ at, z }, i) => ({
    from: at,
    to: edges[i + 1]?.at ?? at + LAST_ROW,
    z,
    below: edges[i - 1]?.z ?? 0,
  }))

/** Steps along a circle around the stage front. Angles in degrees. */
function addArc(
  builder: MeshBuilder,
  steps: Step[],
  [a0, a1]: readonly [number, number],
  [floor, front]: Colors,
  count = ARC_STEPS,
) {
  const strip = (inner: Vec3[], outer: Vec3[], facing: (p: Vec3) => Vec3, color: string) => {
    for (let i = 0; i < count; i++) {
      const at = inner[i]!
      builder.quad([at, inner[i + 1]!, outer[i + 1]!, outer[i]!], facing(at), color)
    }
  }
  const inwards = ([x, y]: Vec3): Vec3 => [-x, -y, 0]
  const outwards = ([x, y]: Vec3): Vec3 => [x, y, 0]
  for (const { from, to, z, below } of steps) {
    const edge = arcPoints(from, a0, a1, z, count)
    const back = arcPoints(to, a0, a1, z, count)
    strip(edge, back, () => [0, 0, 1], floor)
    strip(arcPoints(from, a0, a1, below, count), edge, inwards, front)
    for (const [end, side] of [
      [0, -1],
      [count, 1],
    ] as const) {
      const [p, q] = [edge[end]!, back[end]!]
      builder.quad(
        [p, q, [q[0], q[1], 0], [p[0], p[1], 0]],
        // Along the circle, away from the block.
        [side * p[1], -side * p[0], 0],
        VIEW.terrace,
      )
    }
  }
  const last = steps[steps.length - 1]!
  const top = arcPoints(last.to, a0, a1, last.z, count)
  strip(arcPoints(last.to, a0, a1, 0, count), top, outwards, VIEW.terrace)
}

/** Steps away from the stage to the left or right, for the side sections. */
function addSide(builder: MeshBuilder, steps: Step[], section: Section) {
  const side = Math.sign(section.x![0])
  for (const { from, to, z } of steps) {
    const x: [number, number] = side < 0 ? [-to, -from] : [from, to]
    builder.box(
      { x, y: section.y!, z: [0, z] },
      { top: SCENE.steps[0], side: SCENE.steps[1], front: VIEW.terrace },
    )
  }
}

export function createTerraces({ sections }: LinkedGeometry, material: Material) {
  const builder = new MeshBuilder()
  const curved = sections.filter((section) => section.shape !== 'rect')
  for (const section of sections) {
    if (section.shape === 'rect') {
      const edges = section.rows.map((row) => ({
        at: Math.abs(row.seats[0]!.x) - SIDE_FRONT,
        z: row.z,
      }))
      addSide(builder, stepsOf(edges), section)
      continue
    }
    const steps = stepsOf(section.rows.map((row) => ({ at: row.radius!, z: row.z })))
    addArc(builder, steps, section.angle!, SCENE.steps)
    // The stairs to the next section of the tier.
    const next = curved[curved.indexOf(section) + 1]
    if (next?.tier !== section.tier) continue
    addArc(builder, steps, [section.angle![1], next.angle![0]], SCENE.stepsAisle, 2)
  }
  const mesh = new Mesh(builder.build(), material)
  mesh.renderOrder = ORDER.terraces
  return mesh
}

// The building: ground, terraces, stage, and everything that can hide the stage. Plain shapes from
// venue-geometry.json, with the colours of the 2D map.
import { Mesh, MeshLambertMaterial, type Material } from 'three'

import type { Blocker, LinkedGeometry, Section } from '@/engine'
import { RISER } from '@/engine/render/band'
import { arcPoints } from '@/engine/render/mapShapes'
import { MAP, NIGHT, TERRACE_COLORS, VIEW } from '@/engine/render/palette'
import type { Vec3 } from '@/engine/render/project3d'
import { MeshBuilder, type BoxColors } from './builder'

const GROUND = 95 // metres to each side
const ARC_STEPS = 14
const LAST_ROW = 0.86 // metres, as on the map
const SIDE_FRONT = 0.42 // from the seats of a side section to the edge of their row
/** Thin layers over the ground: far enough apart for the depth buffer of the map camera. */
const LAYER = 0.04

/** One step of a terrace, from its front edge to that of the next. */
interface Step {
  from: number
  to: number
  z: number
  /** The floor in front of it. */
  below: number
}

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
  colors: readonly [string, string],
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
  steps.forEach(({ from, to, z, below }, i) => {
    const edge = arcPoints(from, a0, a1, z, count)
    const back = arcPoints(to, a0, a1, z, count)
    strip(edge, back, () => [0, 0, 1], colors[i % 2]!)
    strip(arcPoints(from, a0, a1, below, count), edge, inwards, MAP.wall[0])
    for (const [end, side] of [
      [0, -1],
      [count, 1],
    ] as const) {
      const [p, q] = [edge[end]!, back[end]!]
      builder.quad(
        [p, q, [q[0], q[1], 0], [p[0], p[1], 0]],
        // Along the circle, away from the block.
        [side * p[1], -side * p[0], 0],
        MAP.wall[1],
      )
    }
  })
  const last = steps[steps.length - 1]!
  const top = arcPoints(last.to, a0, a1, last.z, count)
  strip(arcPoints(last.to, a0, a1, 0, count), top, outwards, MAP.wall[1])
}

/** Steps away from the stage to the left or right, for the side sections. */
function addSide(builder: MeshBuilder, steps: Step[], section: Section, colors: BoxColors[]) {
  const side = Math.sign(section.x![0])
  const y = section.y!
  steps.forEach(({ from, to, z }, i) => {
    const x: [number, number] = side < 0 ? [-to, -from] : [from, to]
    builder.box({ x, y, z: [0, z] }, colors[i % 2]!)
  })
}

export function terraceGeometry({ sections }: LinkedGeometry) {
  const builder = new MeshBuilder()
  const curved = sections.filter((section) => section.shape !== 'rect')
  for (const section of sections) {
    const colors = section.soldOut ? MAP.soldRows : TERRACE_COLORS[section.category]!
    if (section.shape === 'rect') {
      const steps = stepsOf(
        section.rows.map((row) => ({ at: Math.abs(row.seats[0]!.x) - SIDE_FRONT, z: row.z })),
      )
      const boxes = colors.map((top): BoxColors => ({ top, side: MAP.wall[0] }))
      addSide(builder, steps, section, boxes)
      continue
    }
    const steps = stepsOf(section.rows.map((row) => ({ at: row.radius!, z: row.z })))
    addArc(builder, steps, section.angle!, colors)
    // The stairs to the next section of the tier.
    const next = curved[curved.indexOf(section) + 1]
    if (next?.tier !== section.tier) continue
    addArc(builder, steps, [section.angle![1], next.angle![0]], [MAP.stairs, MAP.stairs], 2)
  }
  return builder.build()
}

export function groundGeometry({ pit }: LinkedGeometry) {
  const builder = new MeshBuilder()
  const up: Vec3 = [0, 0, 1]
  builder.quad(
    [
      [-GROUND, -GROUND, -LAYER],
      [GROUND, -GROUND, -LAYER],
      [GROUND, GROUND, -LAYER],
      [-GROUND, GROUND, -LAYER],
    ],
    up,
    MAP.concourse,
  )
  const edge = arcPoints(pit.radius, pit.angle[0], pit.angle[1], 0, 40)
  const centre: Vec3 = [0, 0, 0]
  for (let i = 0; i < edge.length - 1; i++) {
    builder.quad([centre, edge[i]!, edge[i + 1]!, centre], up, MAP.pit[2])
  }
  return builder.build()
}

export function stageGeometry({ stage, backdrop, roof }: LinkedGeometry) {
  const floor = stage.z as number
  const [x0, x1] = stage.x
  const builder = new MeshBuilder()
    .box(
      { x: stage.x, y: stage.y, z: [0, floor] },
      { top: MAP.stageFloor[2], side: MAP.stageFront },
    )
    .box(roof, { top: MAP.stageFront, side: MAP.stageFront, front: VIEW.deskCanopy[2] })
    .box(
      {
        x: [...RISER.x],
        y: [RISER.y - RISER.depth, RISER.y],
        z: [floor, floor + RISER.height],
      },
      { top: VIEW.riser[2], side: VIEW.riser[1], front: VIEW.riser[0] },
    )
  const wall = (z0: number, z1: number, color: string) =>
    builder.quad(
      [
        [x0, backdrop.y, z0],
        [x1, backdrop.y, z0],
        [x1, backdrop.y, z1],
        [x0, backdrop.y, z1],
      ],
      [0, 1, 0],
      color,
    )
  wall(...backdrop.z, NIGHT.led)
  wall(backdrop.z[1], roof.z[0], VIEW.stageHeader)
  // The sides are seen from inside only, as in 2D: from outside they would hide the stage, which
  // lineOfSight does not know.
  for (const [x, facing] of [
    [x0, 1],
    [x1, -1],
  ] as const) {
    builder.quad(
      [
        [x, backdrop.y, floor],
        [x, stage.y[1], floor],
        [x, stage.y[1], roof.z[0]],
        [x, backdrop.y, roof.z[0]],
      ],
      [facing, 0, 0],
      VIEW.stageSide[0],
    )
  }
  return builder.build()
}

const BLOCKER_COLORS: Record<string, BoxColors> = {
  tower: { top: MAP.deskTop, side: MAP.deskTop },
  desk: { top: VIEW.deskConsole[2], side: VIEW.deskConsole[1], front: VIEW.deskConsole[0] },
  screen: { top: VIEW.screenSide, side: VIEW.screenSide, front: NIGHT.beamBlue },
}

/** One solid mesh for each box of lineOfSight, so that the picture and the chips agree. */
export function blockerMeshes(blockers: Blocker[], material: Material) {
  return blockers.map((blocker) => {
    const colors = BLOCKER_COLORS[blocker.name.split('-')[0]!]!
    const mesh = new Mesh(new MeshBuilder().box(blocker, colors).build(), material)
    mesh.name = blocker.name
    return mesh
  })
}

export const createSolid = () => new MeshLambertMaterial({ vertexColors: true })

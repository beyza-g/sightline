// What stands in front of the stage: roof, towers, side screens and the sound desk. The boxes of
// lineOfSight are solid, and trusses, frames and edges are laid around them.
import { Mesh, type Material } from 'three'

import type { Blocker, VenueEngine } from '@/engine'
import { makeCanvas } from '@/engine/images'
import { lerp } from '@/engine/math'
import { SCENE, VIEW } from '@/engine/render/palette'
import type { Vec3 } from '@/engine/render/project3d'
import { STAGE_BEAMS } from '@/engine/render/viewStage'
import { MeshBuilder, type BoxColors } from './builder'
import { createPicture, createScrim, createTexture } from './materials'
import { ORDER } from './order'
import { pictureGeometry } from './stage'

const BAR = 0.032 // metres
const EDGE = 0.042
const LATTICE_STEPS = 16

const plain = (color: string): BoxColors => ({ top: color, side: color })
const [consoleFront, consoleSide, consoleTop] = VIEW.deskConsole
const [canopyFront, canopySide, canopyTop] = VIEW.deskCanopy

/** One solid mesh for each box of lineOfSight, so that the picture and the chips agree. */
export function createBlockerMeshes(blockers: Blocker[], solid: Material) {
  const consoleHeight = blockers.find(({ name }) => name === 'desk')!.z[1]
  const scrim = createScrim(0.6)
  return blockers.map((blocker) => {
    const { name, z } = blocker
    // The desk is three boxes: the console, the crew behind it, and the canopy.
    const isCrew = name === 'desk' && z[1] === 2
    const colors = name.startsWith('screen')
      ? plain(VIEW.screenSide)
      : name === 'tower'
        ? plain(SCENE.trussCore)
        : isCrew
          ? plain(SCENE.trussCore)
          : z[0] > 0
            ? { top: canopyTop, side: canopySide, front: canopyFront }
            : { top: consoleTop, side: consoleSide, front: consoleFront }
    // The lower part of the crew area is the console itself.
    const box = isCrew ? { ...blocker, z: [consoleHeight, z[1]] as [number, number] } : blocker
    const mesh = new Mesh(new MeshBuilder().box(box, colors).build(), isCrew ? scrim : solid)
    mesh.name = name
    mesh.renderOrder = ORDER.structures + (isCrew ? 0.5 : 0)
    return mesh
  })
}

/** A flat truss between two parallel edges: both edges, and a zigzag from one to the other. */
function addTruss(
  builder: MeshBuilder,
  [a0, a1]: readonly [Vec3, Vec3],
  [b0, b1]: readonly [Vec3, Vec3],
  steps: number,
  [bar, edge]: readonly [string, string],
) {
  const at = ([from, to]: readonly [Vec3, Vec3], share: number) =>
    from.map((value, i) => lerp(value, to[i]!, share)) as Vec3
  builder.bar(a0, a1, EDGE, edge).bar(b0, b1, EDGE, edge)
  for (let i = 0; i < steps; i++) {
    const [from, to] =
      i % 2
        ? ([
            [b0, b1],
            [a0, a1],
          ] as const)
        : ([
            [a0, a1],
            [b0, b1],
          ] as const)
    builder.bar(at(from, i / steps), at(to, (i + 1) / steps), BAR, bar)
  }
}

export function createStructures(
  { geometry, blockers, pictures }: Pick<VenueEngine, 'geometry' | 'blockers' | 'pictures'>,
  solid: Material,
) {
  const { art, loaded } = pictures
  const { towers, roof, screens, desk } = geometry
  const meshes: Mesh[] = createBlockerMeshes(blockers, solid)
  const add = (mesh: Mesh, order: number = ORDER.structures) => {
    mesh.renderOrder = order
    meshes.push(mesh)
  }
  const trim = new MeshBuilder()

  const towerColors = [SCENE.truss, SCENE.trussEdge] as const
  for (const { x, y, z } of towers) {
    const side = (ax: number, ay: number, bx: number, by: number) =>
      addTruss(
        trim,
        [
          [ax, ay, z[0]],
          [ax, ay, z[1]],
        ],
        [
          [bx, by, z[0]],
          [bx, by, z[1]],
        ],
        LATTICE_STEPS,
        towerColors,
      )
    side(x[0], y[1], x[1], y[1])
    side(x[0], y[0], x[1], y[0])
    side(x[0], y[0], x[0], y[1])
    side(x[1], y[0], x[1], y[1])
  }

  // The roof: a dark slab inside a box truss that runs around it, and a truss below for the lamps.
  const [x0, x1] = roof.x
  const [y0, y1] = roof.y
  const [z0, z1] = roof.z
  const deep = 0.7
  trim.box(
    { x: [x0 + deep, x1 - deep], y: [y0 + deep, y1 - deep], z: [z0 + 0.02, z1 - 0.04] },
    plain(SCENE.trussCore),
  )
  const roofColors = [SCENE.roofBar, SCENE.roofEdge] as const
  const innerColors = [SCENE.truss, SCENE.truss] as const
  const height = z1 - z0
  /** A truss between two lines, both from left to right or from back to front. */
  const lay = (
    [a0, a1]: readonly [Vec3, Vec3],
    [dx, dy, dz]: Vec3,
    steps: number,
    colors: readonly [string, string],
  ) => {
    const move = ([x, y, z]: Vec3): Vec3 => [x + dx, y + dy, z + dz]
    addTruss(trim, [a0, a1], [move(a0), move(a1)], steps, colors)
  }
  for (const [outer, inner] of [
    [y1, y1 - deep],
    [y0, y0 + deep],
  ] as const) {
    const at = (y: number, z: number) => [[x0, y, z] as Vec3, [x1, y, z] as Vec3] as const
    lay(at(outer, z0), [0, 0, height], 40, roofColors)
    lay(at(inner, z0), [0, 0, height], 40, innerColors)
    for (const z of [z0, z1]) lay(at(outer, z), [0, inner - outer, 0], 40, innerColors)
  }
  for (const [outer, inner] of [
    [x0, x0 + deep],
    [x1, x1 - deep],
  ] as const) {
    const at = (x: number, z: number) => [[x, y0, z] as Vec3, [x, y1, z] as Vec3] as const
    lay(at(outer, z0), [0, 0, height], 16, roofColors)
    lay(at(inner, z0), [0, 0, height], 16, innerColors)
    for (const z of [z0, z1]) lay(at(outer, z), [inner - outer, 0, 0], 16, innerColors)
  }
  const rail = [[-10.9, -1, 10.75] as Vec3, [10.9, -1, 10.75] as Vec3] as const
  lay(rail, [0, 0, 0.24], 44, innerColors)
  for (const [x] of STAGE_BEAMS) {
    trim.box({ x: [x - 0.11, x + 0.11], y: [-1.2, -0.9], z: [10.66, 10.96] }, plain(SCENE.lampBody))
  }

  const feed = createTexture(art.feed())
  for (const screen of screens) {
    const [a, b] = screen.x
    const [c, d] = screen.z
    const [back, face] = [screen.y - 0.15, screen.y + 0.15]
    const frame = 0.12
    // A frame around the box: four sides, so that the box itself stays as it is.
    for (const [x, z] of [
      [
        [a - frame, a],
        [c - frame, d + frame],
      ],
      [
        [b, b + frame],
        [c - frame, d + frame],
      ],
      [
        [a, b],
        [c - frame, c],
      ],
      [
        [a, b],
        [d, d + frame],
      ],
    ] as [[number, number], [number, number]][]) {
      trim.box({ x, y: [back, face], z }, plain(VIEW.screenFrame))
    }
    for (let i = 1; i < 5; i++) {
      const [x, z] = [lerp(a, b, i / 5), lerp(c, d, i / 5)]
      trim.bar([x, back, c], [x, back, d], 0.025, SCENE.screenGrid)
      trim.bar([a, back, z], [b, back, z], 0.025, SCENE.screenGrid)
    }
    const y = face + 0.01
    const corners: Vec3[] = [
      [a, y, d],
      [b, y, d],
      [b, y, c],
      [a, y, c],
    ]
    const picture = new Mesh(pictureGeometry(corners, [0, 0, 1, 1]), createPicture(feed))
    add(picture)
  }

  // The desk: posts, pale edges, the working light, and the screens of the mixer.
  const [left, right] = desk.x
  const [near, far] = desk.y
  const [canopyLow, canopyHigh] = desk.canopy
  for (const x of [left + 0.03, right - 0.03]) {
    for (const y of [near + 0.03, far - 0.03]) {
      trim.bar([x, y, desk.console[1]], [x, y, canopyLow], 0.06, VIEW.deskPost)
    }
  }
  const [edge, deskTop] = [0.035, desk.console[1]]
  trim.bar([left, far, deskTop], [right, far, deskTop], edge, SCENE.deskEdge)
  for (const y of [near, far]) {
    trim.bar([left, y, canopyHigh], [right, y, canopyHigh], edge, SCENE.canopyEdge)
  }
  trim.bar([left + 0.3, far, canopyLow], [right - 0.3, far, canopyLow], 0.05, SCENE.deskLight)
  for (let i = 1; i < 4; i++) {
    const x = lerp(left, right, i / 4)
    trim.bar([x, far, 0], [x, far, deskTop], 0.02, VIEW.deskFoot)
  }
  add(new Mesh(trim.build(), solid))

  const mixer: Vec3[] = [
    [left + 0.15, 11.6, 1.62],
    [right - 0.15, 11.6, 1.62],
    [right - 0.15, 11.9, 0.85],
    [left + 0.15, 11.9, 0.85],
  ]
  const mixerMaterial = createPicture(createTexture(loaded.desk ?? makeCanvas(1, 1)))
  mixerMaterial.color.setScalar(0.6) // as dim as in 2D
  add(new Mesh(pictureGeometry(mixer, [0, 0, 1, 1]), mixerMaterial))
  return meshes
}
